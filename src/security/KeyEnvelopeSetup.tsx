import React, { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { CheckCircle2, Key, Loader2, X } from 'lucide-react';
import { toast } from 'react-hot-toast';
import { doc, getDocFromServer, runTransaction } from 'firebase/firestore';
import { db } from '../firebase';
import { createKeyEnvelope, unlockKeyEnvelope, unlockKeyEnvelopeWithRecoveryCode } from './keyEnvelope';
import type { KeyEnvelopeV2 } from './keyEnvelope';

type SetupStatus = 'loading' | 'missing' | 'pending' | 'ready' | 'error';

interface KeyEnvelopeSetupProps {
  uid: string;
}

function createSetupId(): string {
  const bytes = globalThis.crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

function hasSameEnvelope(saved: unknown, expected: KeyEnvelopeV2): boolean {
  if (!saved || typeof saved !== 'object') return false;
  const candidate = saved as KeyEnvelopeV2;
  return candidate.version === expected.version
    && candidate.kdf === expected.kdf
    && candidate.iterations === expected.iterations
    && candidate.salt === expected.salt
    && candidate.iv === expected.iv
    && candidate.wrappedKey === expected.wrappedKey
    && candidate.recovery?.version === expected.recovery?.version
    && candidate.recovery?.kdf === expected.recovery?.kdf
    && candidate.recovery?.salt === expected.recovery?.salt
    && candidate.recovery?.iv === expected.recovery?.iv
    && candidate.recovery?.wrappedKey === expected.recovery?.wrappedKey;
}

export default function KeyEnvelopeSetup({ uid }: KeyEnvelopeSetupProps) {
  const [status, setStatus] = useState<SetupStatus>('loading');
  const [statusReload, setStatusReload] = useState(0);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [passphrase, setPassphrase] = useState('');
  const [confirmPassphrase, setConfirmPassphrase] = useState('');
  const [pendingSetupId, setPendingSetupId] = useState<string | null>(null);
  const [setupTargetId, setSetupTargetId] = useState<string | null>(null);
  const [pendingEnvelope, setPendingEnvelope] = useState<KeyEnvelopeV2 | null>(null);
  const [recoveryCode, setRecoveryCode] = useState('');
  const [recoverySaved, setRecoverySaved] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isUnlockModalOpen, setIsUnlockModalOpen] = useState(false);
  const [unlockMode, setUnlockMode] = useState<'passphrase' | 'recovery'>('passphrase');
  const [unlockSecret, setUnlockSecret] = useState('');
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState('');
  const [unlockVerified, setUnlockVerified] = useState(false);

  useEffect(() => {
    let active = true;
    if (!uid) {
      setStatus('loading');
      return () => { active = false; };
    }

    setStatus('loading');
    getDocFromServer(doc(db, 'usuarios', uid, 'seguridad', 'keyEnvelopeV2'))
      .then(snapshot => {
        if (!active) return;
        if (!snapshot.exists()) {
          setPendingSetupId(null);
          setSetupTargetId(null);
          setStatus('missing');
          return;
        }
        const savedData = snapshot.data();
        const savedStatus = savedData?.status;
        if (savedStatus === 'ready') {
          setPendingSetupId(null);
          setSetupTargetId(null);
          setStatus('ready');
        } else if (savedStatus === 'pending_confirmation' && typeof savedData?.setupId === 'string') {
          setPendingSetupId(savedData.setupId);
          setSetupTargetId(savedData.setupId);
          setStatus('pending');
        } else {
          setPendingSetupId(null);
          setSetupTargetId(null);
          setStatus('error');
        }
      })
      .catch(() => {
        if (active) setStatus('error');
      });

    return () => { active = false; };
  }, [uid, statusReload]);

  const clearSetup = () => {
    setPassphrase('');
    setConfirmPassphrase('');
    setSetupTargetId(null);
    setPendingEnvelope(null);
    setRecoveryCode('');
    setRecoverySaved(false);
    setError('');
  };

  const openSetup = () => {
    clearSetup();
    setSetupTargetId(status === 'pending' ? pendingSetupId : null);
    setIsModalOpen(true);
  };

  const closeSetup = () => {
    if (loading) return;
    setIsModalOpen(false);
    clearSetup();
  };

  const handleCreateEnvelope = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!uid || loading) return;

    if (passphrase.length < 16 || passphrase.length > 1024) {
      setError('La frase debe tener entre 16 y 1024 caracteres.');
      return;
    }
    if (passphrase !== confirmPassphrase) {
      setError('Las frases no coinciden.');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const { envelope, recoveryCode: nextRecoveryCode } = await createKeyEnvelope(uid, passphrase);
      const envelopeRef = doc(db, 'usuarios', uid, 'seguridad', 'keyEnvelopeV2');
      const nextSetupId = createSetupId();
      await runTransaction(db, async transaction => {
        const snapshot = await transaction.get(envelopeRef);
        const previous = snapshot.data();
        if (snapshot.exists() && previous?.status === 'ready') {
          throw new Error('KEY_ENVELOPE_ALREADY_FINALIZED');
        }
        if (setupTargetId
          ? !snapshot.exists() || previous?.status !== 'pending_confirmation' || previous?.setupId !== setupTargetId
          : snapshot.exists()) {
          throw new Error('KEY_ENVELOPE_CHANGED');
        }

        const now = new Date().toISOString();
        transaction.set(envelopeRef, {
          version: 2,
          status: 'pending_confirmation',
          setupId: nextSetupId,
          envelope,
          createdAt: previous?.createdAt || now,
          updatedAt: now
        });
      });

      setPendingSetupId(nextSetupId);
      setSetupTargetId(nextSetupId);
      setPendingEnvelope(envelope);
      setRecoveryCode(nextRecoveryCode);
      setRecoverySaved(false);
      setStatus('pending');
      setPassphrase('');
      setConfirmPassphrase('');
    } catch (cause) {
      if (cause instanceof Error && cause.message === 'KEY_ENVELOPE_ALREADY_FINALIZED') {
        setStatus('ready');
        setError('Ya existe una clave v2 confirmada; no se reemplazó.');
      } else if (cause instanceof Error && cause.message === 'KEY_ENVELOPE_CHANGED') {
        setError('La preparación cambió en otro dispositivo. Se actualizará el estado; genera el código de nuevo.');
        setStatusReload(value => value + 1);
      } else {
        setError('No se pudo preparar la clave. Revisa la conexión e intenta de nuevo.');
      }
    } finally {
      setLoading(false);
    }
  };

  const openUnlock = () => {
    setUnlockMode('passphrase');
    setUnlockSecret('');
    setUnlockError('');
    setIsUnlockModalOpen(true);
  };

  const closeUnlock = () => {
    if (unlocking) return;
    setUnlockSecret('');
    setUnlockError('');
    setIsUnlockModalOpen(false);
  };

  const handleVerifyUnlock = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!uid || !unlockSecret || unlocking) return;

    setUnlocking(true);
    setUnlockError('');
    try {
      const envelopeRef = doc(db, 'usuarios', uid, 'seguridad', 'keyEnvelopeV2');
      const snapshot = await getDocFromServer(envelopeRef);
      const data = snapshot.data();
      if (!snapshot.exists() || data?.status !== 'ready' || !data?.envelope) {
        throw new Error('KEY_ENVELOPE_NOT_READY');
      }

      if (unlockMode === 'passphrase') {
        await unlockKeyEnvelope(uid, unlockSecret, data.envelope as KeyEnvelopeV2);
      } else {
        await unlockKeyEnvelopeWithRecoveryCode(uid, unlockSecret, data.envelope as KeyEnvelopeV2);
      }

      setUnlockVerified(true);
      setIsUnlockModalOpen(false);
      toast.success('Desbloqueo v2 verificado. La clave no se activó en esta sesión.');
    } catch {
      setUnlockError('No se pudo desbloquear con ese dato. Verifica la frase o el código e intenta de nuevo.');
    } finally {
      setUnlockSecret('');
      setUnlocking(false);
    }
  };

  const handleConfirmRecoveryCode = async () => {
    if (!uid || !pendingEnvelope || !recoveryCode || !recoverySaved || loading) return;

    setLoading(true);
    setError('');
    try {
      const envelopeRef = doc(db, 'usuarios', uid, 'seguridad', 'keyEnvelopeV2');
      await runTransaction(db, async transaction => {
        const snapshot = await transaction.get(envelopeRef);
        const data = snapshot.data();
        if (!snapshot.exists()
          || data?.status !== 'pending_confirmation'
          || data?.setupId !== setupTargetId
          || !hasSameEnvelope(data?.envelope, pendingEnvelope)) {
          throw new Error('KEY_ENVELOPE_CHANGED');
        }
        transaction.update(envelopeRef, { status: 'ready', confirmedAt: new Date().toISOString() });
      });

      setStatus('ready');
      setPendingSetupId(null);
      setSetupTargetId(null);
      setIsModalOpen(false);
      clearSetup();
      toast.success('Clave v2 preparada. El inicio de sesión y los datos actuales no cambiaron.');
    } catch (cause) {
      if (cause instanceof Error && cause.message === 'KEY_ENVELOPE_CHANGED') {
        setRecoveryCode('');
        setPendingEnvelope(null);
        setRecoverySaved(false);
        setSetupTargetId(null);
        setStatus('pending');
        setStatusReload(value => value + 1);
        setError('La preparación cambió en otro dispositivo. Este código ya no es válido; genera uno nuevo.');
      } else {
        setError('No se pudo confirmar todavía. Mantén esta ventana abierta e intenta de nuevo.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <section className="bg-white/5 border border-white/10 rounded-2xl p-5 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400">
              <Key className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-xs font-black text-white uppercase tracking-wider">Preparación de clave v2</h4>
              <p className="text-[11px] text-slate-400">
                {status === 'loading' && 'Consultando la configuración de seguridad…'}
                {status === 'missing' && 'Crea una frase de cifrado y guarda el código de recuperación para una futura migración.'}
                {status === 'pending' && 'La preparación quedó sin confirmar. El código anterior no puede volver a mostrarse; reiníciala para generar otro.'}
                {status === 'ready' && 'La frase y el código quedaron configurados. La clave aún no se usa para el login ni para los registros existentes.'}
                {status === 'error' && 'No fue posible verificar el estado de esta configuración.'}
              </p>
            </div>
          </div>

          {status === 'missing' && (
            <button type="button" onClick={openSetup} className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer">
              Preparar clave v2
            </button>
          )}
          {status === 'pending' && (
            <button type="button" onClick={openSetup} className="bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer">
              Reiniciar preparación
            </button>
          )}
          {status === 'ready' && (
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-emerald-400">
                <CheckCircle2 className="w-4 h-4" /> Confirmada
              </span>
              <button type="button" onClick={openUnlock} className="bg-white/5 hover:bg-white/10 text-white border border-white/10 px-3 py-2 rounded-xl text-xs font-bold cursor-pointer">
                Probar desbloqueo
              </button>
            </div>
          )}
          {status === 'loading' && <Loader2 className="w-4 h-4 animate-spin text-slate-400" />}
          {status === 'error' && (
            <button type="button" onClick={() => setStatusReload(value => value + 1)} className="text-xs font-bold text-sky-300 hover:text-sky-200 cursor-pointer">
              Reintentar
            </button>
          )}
        </div>
        <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 px-3 py-2 text-[10px] leading-relaxed text-amber-200/80">
          Esta preparación no cambia la clave activa, no migra registros ni modifica datos financieros. El login continúa usando el mecanismo actual hasta completar y validar la migración.
          {unlockVerified && <span className="block mt-1 text-emerald-300">El desbloqueo v2 se verificó en esta sesión; esa clave se descartó y no protege los datos actuales.</span>}
        </div>
      </section>

      {isModalOpen && (
        <div className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="key-v2-setup-title">
          <div className="bg-slate-900 border border-white/10 rounded-2xl w-full max-w-lg p-6 shadow-2xl flex flex-col gap-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 id="key-v2-setup-title" className="text-sm font-black text-white uppercase">Preparar recuperación v2</h3>
                <p className="text-[10px] text-slate-400 mt-1">No reemplaza la clave que protege tus datos actuales.</p>
              </div>
              <button type="button" onClick={closeSetup} disabled={loading} aria-label="Cerrar" className="text-slate-400 hover:text-white disabled:opacity-40 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">{error}</div>}

            {!recoveryCode ? (
              <form onSubmit={handleCreateEnvelope} className="flex flex-col gap-4">
                <div className="rounded-xl border border-sky-500/20 bg-sky-500/5 p-3 text-[11px] leading-relaxed text-sky-100/80">
                  Usa una frase única de al menos 16 caracteres y guárdala fuera de la aplicación. No podremos recuperarla si la pierdes.
                </div>
                <label className="flex flex-col gap-1.5 text-[10px] font-bold text-slate-300">
                  Frase de cifrado
                  <input
                    type="password"
                    value={passphrase}
                    onChange={event => setPassphrase(event.target.value)}
                    autoComplete="new-password"
                    minLength={16}
                    maxLength={1024}
                    required
                    className="w-full bg-slate-950/60 border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white"
                  />
                </label>
                <label className="flex flex-col gap-1.5 text-[10px] font-bold text-slate-300">
                  Confirmar frase
                  <input
                    type="password"
                    value={confirmPassphrase}
                    onChange={event => setConfirmPassphrase(event.target.value)}
                    autoComplete="new-password"
                    minLength={16}
                    maxLength={1024}
                    required
                    className="w-full bg-slate-950/60 border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white"
                  />
                </label>
                <button
                  type="submit"
                  disabled={loading || passphrase.length < 16 || passphrase !== confirmPassphrase}
                  className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
                >
                  {loading ? <span className="inline-flex items-center justify-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Preparando…</span> : 'Generar código de recuperación'}
                </button>
              </form>
            ) : (
              <div className="flex flex-col gap-4">
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-100">
                  Guarda este código ahora. Solo se muestra una vez y no se almacena en la aplicación. Si cierras esta ventana sin confirmar, tendrás que generar otro.
                </div>
                <div className="rounded-xl border border-white/10 bg-slate-950 p-4 text-center">
                  <code className="select-all break-all font-mono text-sm tracking-[0.12em] text-white">{recoveryCode}</code>
                </div>
                <label className="flex items-start gap-2 rounded-xl border border-white/10 bg-white/5 p-3 text-xs leading-relaxed text-slate-200 cursor-pointer">
                  <input type="checkbox" checked={recoverySaved} onChange={event => setRecoverySaved(event.target.checked)} className="mt-0.5 accent-emerald-500" />
                  <span>Confirmo que guardé el código en un lugar seguro y entiendo que no podrá mostrarse de nuevo.</span>
                </label>
                <button
                  type="button"
                  disabled={!recoverySaved || loading}
                  onClick={handleConfirmRecoveryCode}
                  className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 py-2.5 rounded-xl text-xs font-bold cursor-pointer"
                >
                  {loading ? <span className="inline-flex items-center justify-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Confirmando…</span> : 'Confirmar y finalizar'}
                </button>
                <p className="text-[10px] text-slate-500 text-center">Si pierdes la frase y el código, la clave v2 no se podrá recuperar.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {isUnlockModalOpen && (
        <div className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="key-v2-unlock-title">
          <div className="bg-slate-900 border border-white/10 rounded-2xl w-full max-w-md p-6 shadow-2xl flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 id="key-v2-unlock-title" className="text-sm font-black text-white uppercase">Comprobar desbloqueo v2</h3>
                <p className="text-[10px] text-slate-400 mt-1">La clave obtenida no se activa ni se aplica a tus registros.</p>
              </div>
              <button type="button" onClick={closeUnlock} disabled={unlocking} aria-label="Cerrar" className="text-slate-400 hover:text-white disabled:opacity-40 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => { setUnlockMode('passphrase'); setUnlockSecret(''); setUnlockError(''); }} className={unlockMode === 'passphrase' ? 'bg-emerald-500 text-slate-950 rounded-lg py-2 text-xs font-bold' : 'bg-white/5 text-slate-300 rounded-lg py-2 text-xs font-bold'}>
                Frase
              </button>
              <button type="button" onClick={() => { setUnlockMode('recovery'); setUnlockSecret(''); setUnlockError(''); }} className={unlockMode === 'recovery' ? 'bg-emerald-500 text-slate-950 rounded-lg py-2 text-xs font-bold' : 'bg-white/5 text-slate-300 rounded-lg py-2 text-xs font-bold'}>
                Código
              </button>
            </div>

            {unlockError && <div role="alert" className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">{unlockError}</div>}

            <form onSubmit={handleVerifyUnlock} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5 text-[10px] font-bold text-slate-300">
                {unlockMode === 'passphrase' ? 'Frase de cifrado' : 'Código de recuperación'}
                <input
                  type={unlockMode === 'passphrase' ? 'password' : 'text'}
                  value={unlockSecret}
                  onChange={event => setUnlockSecret(event.target.value)}
                  autoComplete="off"
                  maxLength={unlockMode === 'passphrase' ? 1024 : 43}
                  required
                  className="w-full bg-slate-950/60 border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white"
                />
              </label>
              <button type="submit" disabled={unlocking || !unlockSecret} className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 py-2.5 rounded-xl text-xs font-bold cursor-pointer">
                {unlocking ? <span className="inline-flex items-center justify-center gap-2"><Loader2 className="w-4 h-4 animate-spin" /> Comprobando…</span> : 'Comprobar desbloqueo'}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
