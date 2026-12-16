import { useState } from 'react';
import type { Firestore } from 'firebase/firestore';
import { migrateLegacyDocuments, scanLegacyDocuments, type LegacyMigrationReport, type LegacyScanReport } from '../application/legacyDataMigration';

interface LegacyDataMigrationPanelProps {
  db: Firestore;
  uid: string;
  encryptionKey: CryptoKey | null;
}

const numberOf = (report: LegacyScanReport, field: 'legacyBase64' | 'plaintext' | 'encrypted' | 'mixedOrInvalid') =>
  Object.values(report.collections).reduce((total, counts) => total + (counts?.[field] ?? 0), 0);

export default function LegacyDataMigrationPanel({ db, uid, encryptionKey }: LegacyDataMigrationPanelProps) {
  const [scanReport, setScanReport] = useState<LegacyScanReport | null>(null);
  const [migrationReport, setMigrationReport] = useState<LegacyMigrationReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const inspect = async () => {
    setLoading(true);
    setError('');
    try {
      setScanReport(await scanLegacyDocuments(db, uid));
      setMigrationReport(null);
    } catch {
      setError('No fue posible analizar los registros. Verifica tu sesión e inténtalo de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  const migrate = async () => {
    const count = scanReport ? numberOf(scanReport, 'legacyBase64') + numberOf(scanReport, 'plaintext') : 0;
    if (!encryptionKey || count === 0) return;
    const confirmed = globalThis.confirm(
      `Se cifrarán ${count} registros legacy de tu cuenta. Cada registro se verificará antes de guardarse. ¿Continuar?`
    );
    if (!confirmed) return;

    setLoading(true);
    setError('');
    try {
      const result = await migrateLegacyDocuments(db, uid, encryptionKey, { maxDocuments: 500 });
      setMigrationReport(result);
      setScanReport(await scanLegacyDocuments(db, uid));
    } catch {
      setError('La migración se detuvo. Los registros confirmados se conservaron y puedes volver a ejecutarla.');
    } finally {
      setLoading(false);
    }
  };

  const legacyCount = scanReport ? numberOf(scanReport, 'legacyBase64') + numberOf(scanReport, 'plaintext') : 0;

  return (
    <section className="bg-white/5 border border-white/10 rounded-2xl p-5 flex flex-col gap-4">
      <div>
        <h4 className="text-xs font-black text-white uppercase tracking-wider">Recuperación de registros legacy</h4>
        <p className="text-xs text-slate-400 mt-2">
          Analiza los formatos guardados sin mostrar su contenido y convierte registros antiguos a AES-GCM.
        </p>
      </div>
      <div className="flex flex-wrap gap-2.5">
        <button
          type="button"
          onClick={inspect}
          disabled={!uid || loading}
          className="bg-white/5 hover:bg-white/10 text-white border border-white/10 py-2.5 px-3 rounded-xl text-xs font-bold disabled:opacity-50"
        >
          {loading ? 'Procesando...' : 'Analizar registros'}
        </button>
        <button
          type="button"
          onClick={migrate}
          disabled={!scanReport || !encryptionKey || legacyCount === 0 || loading}
          className="bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 py-2.5 px-3 rounded-xl text-xs font-bold disabled:opacity-50"
        >
          Cifrar registros legacy
        </button>
      </div>
      {scanReport && (
        <dl className="grid grid-cols-2 gap-2 text-xs text-slate-300">
          <div>Inspeccionados: <strong>{scanReport.scanned}</strong></div>
          <div>Base64 legacy: <strong>{numberOf(scanReport, 'legacyBase64')}</strong></div>
          <div>Texto plano: <strong>{numberOf(scanReport, 'plaintext')}</strong></div>
          <div>Ya cifrados: <strong>{numberOf(scanReport, 'encrypted')}</strong></div>
          <div>Mixtos o inválidos: <strong>{numberOf(scanReport, 'mixedOrInvalid')}</strong></div>
        </dl>
      )}
      {migrationReport && (
        <p role="status" className="text-xs text-slate-300">
          Migrados: {migrationReport.migrated}; errores: {migrationReport.failed}.
          {migrationReport.complete ? ' Escaneo completado.' : ' Quedaron registros pendientes; vuelve a ejecutar para continuar.'}
          {numberOf(scanReport!, 'mixedOrInvalid') > 0 ? ' Los registros mixtos o inválidos se conservaron sin cambios.' : ''}
        </p>
      )}
      {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
    </section>
  );
}
