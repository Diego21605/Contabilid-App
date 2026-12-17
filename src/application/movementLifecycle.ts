import { collection, doc, runTransaction, type Firestore, type Transaction, type DocumentData, type DocumentReference } from 'firebase/firestore';
import { decryptDoc, encryptDoc, requireEncryptionKey } from '../security';
import { isCreditCardAccount } from '../utils/financialDomain';
import { applyImpact, canonicalizeDebtFields, canonicalizeMovement, moneyCents, planLifecycle, readMovement, signedImpact, validateId, type AccountImpact, type MovementAction, type MovementRecord } from '../domain/movementLifecycle';

type Ref = DocumentReference<DocumentData>;
type LinkedAccount = {
  ref: Ref; data: DocumentData; debt?: { ref: Ref; data: DocumentData };
  balance: number; original: number | null; creditLimit?: number; accountType: 'credito' | 'deuda'; loan: boolean;
};

export async function readAccount(tx: Transaction, db: Firestore, uid: string, id: string, key: CryptoKey, allowUnknownCardLimit = false, allowArchived = false): Promise<LinkedAccount> {
  const ref = doc(db, 'usuarios', uid, 'cuentas', id);
  const snapshot = await tx.get(ref);
  if (!snapshot.exists()) throw new Error('Cuenta asociada no encontrada.');
  const data = await decryptDoc(snapshot.data(), key);
  if (data.archived === true && !allowArchived) throw new Error('La cuenta está archivada. Restáurala antes de operar.');
  const balance = moneyCents(data.saldo, 'Saldo');
  if (data.tipo !== 'credito' && data.tipo !== 'deuda') throw new Error('Tipo de cuenta no reconocido.');
  if (data.tipo === 'credito') {
    if (data.debtId) throw new Error('Cuenta con deuda vinculada inconsistente.');
    return { ref, data, balance, original: null, accountType: 'credito', loan: false };
  }
  if (balance < 0) throw new Error('Deuda legacy negativa; requiere conciliación.');
  const debtRef = doc(db, 'usuarios', uid, 'deudas', validateId(data.debtId, 'Deuda vinculada'));
  const debtSnap = await tx.get(debtRef);
  if (!debtSnap.exists()) throw new Error('Deuda vinculada no encontrada.');
  const linked = await decryptDoc(debtSnap.data(), key);
  if (linked.archived === true && !allowArchived) throw new Error('La deuda está archivada.');
  if (linked.accountId !== id || moneyCents(linked.balance, 'Saldo de deuda') !== balance) throw new Error('Saldo o vinculación de deuda inconsistente.');
  const debt = { ref: debtRef, data: linked };
  if (isCreditCardAccount(data)) {
    const creditLimit = data.creditLimit == null && allowUnknownCardLimit ? undefined : moneyCents(data.creditLimit, 'Cupo');
    if (creditLimit !== undefined && creditLimit <= 0) throw new Error('Tarjeta sin cupo válido.');
    return { ref, data, debt, balance, original: null, accountType: 'deuda', loan: false, creditLimit };
  }
  // Do not guess capital from conflicting legacy fields.
  const originals = [data.originalDebtAmount, data.originalDebt, linked.originalDebtAmount, linked.originalDebt].filter(v => v != null).map(v => moneyCents(v, 'Deuda original'));
  const original = originals[0];
  if (original === undefined || original < balance || originals.some(v => v !== original)) throw new Error('Capital de deuda inconsistente; requiere conciliación.');
  const paid = [data.paidAmount, linked.paidAmount].filter(v => v != null).map(v => moneyCents(v, 'Capital pagado'));
  if (paid.some(v => v !== original - balance)) throw new Error('Capital pagado inconsistente; requiere conciliación.');
  return { ref, data, debt, balance, original, accountType: 'deuda', loan: true };
}

function impactFor(movement: MovementRecord, parsed: ReturnType<typeof readMovement>, account: LinkedAccount, paired: boolean): AccountImpact {
  const impact = signedImpact(parsed.amount, parsed.type, account.accountType, account.loan);
  const stored = movement.accountImpact as AccountImpact | undefined;
  if (stored != null) {
    if (stored.balance !== impact.balance || stored.original !== impact.original || stored.accountType !== impact.accountType || stored.loan !== impact.loan) throw new Error('Impacto histórico incompatible con la cuenta; requiere conciliación.');
    return stored;
  }
  // An old debt movement may have been clamped, or may have changed only
  // saldo (not principal). Its amount alone does not prove the actual effect.
  if (!paired && account.accountType === 'deuda') throw new Error('Movimiento de deuda anterior sin impacto verificable; requiere conciliación manual.');
  return impact;
}

export function ledgerCountPatch(data: DocumentData, delta: number) {
  if (data.ledgerOpening == null) return {};
  const count = data.ledgerMovementCount;
  if (!Number.isSafeInteger(count) || count < 0 || !Number.isSafeInteger(count + delta) || count + delta < 0) throw new Error('Conteo de movimientos inconsistente.');
  return { ledgerMovementCount: count + delta };
}

export async function prepareAccountWrites(account: LinkedAccount, impact: AccountImpact, factor: number, key: CryptoKey, countDelta = 0, interestDelta = 0) {
  const patch = applyImpact(account.balance, account.original, impact, factor, account.creditLimit);
  const { saldo, ...capital } = patch;
  const writes: { ref: Ref; data: DocumentData }[] = [
    { ref: account.ref, data: await encryptDoc(canonicalizeDebtFields({ ...account.data, ...patch, ...ledgerCountPatch(account.data, countDelta) }), key) },
  ];
  if (account.debt) {
    const interest = moneyCents(account.debt.data.interestPaidYear ?? 0, 'Intereses pagados') + interestDelta;
    if (!Number.isSafeInteger(interest) || interest < 0) throw new Error('Intereses pagados inconsistentes.');
    writes.push({ ref: account.debt.ref, data: await encryptDoc(canonicalizeDebtFields({ ...account.debt.data, ...capital, balance: saldo, ...(interestDelta ? { interestPaidYear: interest / 100 } : {}) }), key) });
  } else if (interestDelta) throw new Error('Intereses sin deuda vinculada.');
  return { writes, after: saldo };
}

// New ordinary movements record the exact financial effect and commit with
// the account and linked debt. No rounding/clamping of unrecorded amounts.
function validateNewMovement(uid: string, rawKey: CryptoKey | null, data: MovementRecord) {
  const key = requireEncryptionKey(rawKey);
  validateId(uid, 'Usuario');
  if (data.isOpening === true || data.movementKind === 'opening' || data.type === 'opening' || data.tipo === 'apertura') throw new Error('Las aperturas se registran al crear la cuenta.');
  if (data.transferId != null || data.paymentId != null) throw new Error('Usa el servicio de operaciones vinculadas.');
  const parsed = readMovement(data);
  if (parsed.status === 'anulado') throw new Error('No se puede registrar un movimiento anulado.');
  return { key, parsed };
}

async function commitNewMovement(db: Firestore, uid: string, key: CryptoKey, data: MovementRecord, movementRef: Ref,
  recurring?: { templateId: string; occurrenceDate: string; instanceKey: string }): Promise<boolean> {
  return runTransaction(db, async tx => {
    if (recurring) {
      const existingSnapshot = await tx.get(movementRef);
      if (existingSnapshot.exists()) {
        const existing = await decryptDoc(existingSnapshot.data(), key);
        if (existing.recurringInstanceKey !== recurring.instanceKey ||
            existing.recurringTemplateId !== recurring.templateId ||
            existing.recurringInstanceDate !== recurring.occurrenceDate) {
          throw new Error('El identificador de esta instancia recurrente ya está ocupado.');
        }
        return false;
      }
    }

    const parsed = readMovement(data);
    const account = await readAccount(tx, db, uid, parsed.accountId, key);
    const impact = signedImpact(parsed.amount, parsed.type, account.accountType, account.loan);
    const prepared = await prepareAccountWrites(account, impact, 1, key, 1);
    const encrypted = await encryptDoc(canonicalizeMovement({
      ...data,
      ...(recurring ? {
        recurringTemplateId: recurring.templateId,
        recurringInstanceDate: recurring.occurrenceDate,
        recurringInstanceKey: recurring.instanceKey
      } : {}),
      accountImpact: impact,
      reconciliationStatus: parsed.status,
      estadoConciliacion: parsed.status
    }), key);
    for (const write of prepared.writes) tx.set(write.ref, write.data);
    tx.set(movementRef, encrypted);
    return true;
  });
}

export async function recordAccountMovement(db: Firestore, uid: string, rawKey: CryptoKey | null, data: MovementRecord): Promise<string> {
  const { key } = validateNewMovement(uid, rawKey, data);
  const movementRef = doc(collection(db, 'usuarios', uid, 'movimientos'));
  await commitNewMovement(db, uid, key, data, movementRef);
  return movementRef.id;
}

async function recurringMovementDocumentId(uid: string, templateId: string, occurrenceDate: string): Promise<string> {
  const instanceKey = uid + ':' + templateId + ':' + occurrenceDate;
  const digest = await globalThis.crypto.subtle.digest('SHA-256', new TextEncoder().encode(instanceKey));
  const hex = Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, '0')).join('');
  return 'recurring-' + hex;
}

export async function recordRecurringAccountMovement(
  db: Firestore,
  uid: string,
  rawKey: CryptoKey | null,
  data: MovementRecord,
  templateId: string,
  occurrenceDate: string
): Promise<boolean> {
  const { key } = validateNewMovement(uid, rawKey, data);
  validateId(templateId, 'Plantilla recurrente');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(occurrenceDate)) throw new Error('Fecha de recurrencia inválida.');
  const instanceKey = templateId + ':' + occurrenceDate;
  const movementId = await recurringMovementDocumentId(uid, templateId, occurrenceDate);
  const movementRef = doc(db, 'usuarios', uid, 'movimientos', movementId);
  return commitNewMovement(db, uid, key, data, movementRef, { templateId, occurrenceDate, instanceKey });
}

export async function mutateMovement(db: Firestore, uid: string, rawKey: CryptoKey | null, id: string, action: MovementAction) {
  const key = requireEncryptionKey(rawKey);
  validateId(uid, 'Usuario');
  validateId(id, 'Movimiento');
  const movementRef = (movementId: string) => doc(db, 'usuarios', uid, 'movimientos', movementId);
  const audit = collection(db, 'usuarios', uid, 'historial_movimientos');
  const eventRef = doc(audit);
  const at = new Date().toISOString();
  return runTransaction(db, async tx => {
    const ref = movementRef(id);
    const snap = await tx.get(ref);
    if (!snap.exists()) {
      if (action.kind === 'delete') return { changed: false, status: null };
      throw new Error('Movimiento no encontrado.');
    }
    const data = await decryptDoc(snap.data(), key);
    if (data.isOpening === true || data.movementKind === 'opening' || data.type === 'opening' || data.tipo === 'apertura' ||
        [data.descripcion, data.description].some(v => typeof v === 'string' && /^Saldo (inicial|pendiente inicial)/i.test(v))) throw new Error('La apertura de una cuenta no se puede anular ni eliminar desde movimientos.');
    const parsed = readMovement(data);
    const entries = [{ ref, data, parsed }];
    let transferId: string | null = null;
    let payment: { id: string; interest: number; targetId: string; debtId: string; interestOnly: boolean } | null = null;
    let goalContribution: { id: string; goalId: string; sourceId: string; amount: number; markerRef: Ref; marker: DocumentData; goalRef: Ref; goal: DocumentData } | null = null;
    if (data.paymentId != null) {
      const paymentId = validateId(data.paymentId, 'Pago');
      const marker = await tx.get(doc(db, 'usuarios', uid, 'pagos_deuda', paymentId));
      if (!marker.exists()) throw new Error('Pago vinculado incompleto.');
      const meta = await decryptDoc(marker.data(), key);
      const outId = 'payment-' + paymentId + '-out';
      const inId = 'payment-' + paymentId + '-in';
      const total = moneyCents(meta.total, 'Pago total');
      const capital = moneyCents(meta.capital, 'Capital');
      const interest = moneyCents(meta.interest, 'Interés');
      if (total !== capital + interest || capital < 0 || interest < 0 || total <= 0 || (id !== outId && id !== inId)) throw new Error('Pago vinculado inconsistente.');
      const targetId = validateId(meta.targetId, 'Cuenta de deuda');
      const debtId = validateId(meta.debtId, 'Deuda');
      if (capital === 0) {
        if (id !== outId || parsed.type !== 'expense' || parsed.amount !== total || parsed.accountId !== meta.sourceId) throw new Error('Pago de intereses inconsistente.');
      } else {
        const otherRef = movementRef(id === outId ? inId : outId);
        const otherSnap = await tx.get(otherRef);
        if (!otherSnap.exists()) throw new Error('Pago vinculado incompleto.');
        const other = await decryptDoc(otherSnap.data(), key);
        const otherParsed = readMovement(other);
        const out = id === outId ? parsed : otherParsed;
        const incoming = id === inId ? parsed : otherParsed;
        if (other.paymentId !== paymentId || out.type !== 'expense' || incoming.type !== 'income' ||
          out.amount !== total || incoming.amount !== capital || out.accountId !== meta.sourceId ||
          incoming.accountId !== targetId || out.status !== incoming.status) throw new Error('Pago vinculado inconsistente.');
        entries.push({ ref: otherRef, data: other, parsed: otherParsed });
      }
      payment = { id: paymentId, interest, targetId, debtId, interestOnly: capital === 0 };
    } else if (data.goalContributionId != null || data.savingsGoalId != null) {
      if (data.goalContributionId == null || data.savingsGoalId == null || parsed.type !== 'expense') throw new Error('Aporte a meta inconsistente.');
      const contributionId = validateId(data.goalContributionId, 'Aporte a meta');
      const goalId = validateId(data.savingsGoalId, 'Meta');
      const markerRef = doc(db, 'usuarios', uid, 'aportes_metas', contributionId);
      const goalRef = doc(db, 'usuarios', uid, 'metas', goalId);
      const [markerSnap, goalSnap] = await Promise.all([tx.get(markerRef), tx.get(goalRef)]);
      if (!markerSnap.exists() || !goalSnap.exists()) throw new Error('Aporte a meta incompleto; requiere conciliación.');
      const [marker, goal] = await Promise.all([
        decryptDoc(markerSnap.data(), key), decryptDoc(goalSnap.data(), key)
      ]);
      const amount = moneyCents(marker.amount, 'Aporte a meta');
      if (marker.goalId !== goalId || marker.sourceId !== parsed.accountId || marker.movementId !== ref.id ||
          amount !== parsed.amount || marker.status !== parsed.status || ref.id !== 'goal-' + contributionId) {
        throw new Error('Aporte a meta inconsistente; requiere conciliación.');
      }
      const history = Array.isArray(goal.history) ? goal.history : [];
      const matches = history.filter((entry: any) => entry?.id === contributionId && entry?.movementId === ref.id);
      if (matches.length !== 1 || moneyCents(matches[0].amount, 'Historial de aporte') !== amount ||
          matches[0].sourceAccountId !== parsed.accountId || matches[0].reconciliationStatus !== parsed.status) {
        throw new Error('Historial del aporte inconsistente; requiere conciliación.');
      }
      goalContribution = { id: contributionId, goalId, sourceId: parsed.accountId, amount, markerRef, marker, goalRef, goal };
    } else if (data.transferId != null) {
      transferId = validateId(data.transferId, 'Transferencia');
      if (!/^[A-Za-z0-9_-]{1,100}$/.test(transferId)) throw new Error('Identificador de transferencia inválido.');
      const out = transferId + '-out';
      const incoming = transferId + '-in';
      if (id !== out && id !== incoming) throw new Error('Identificador de movimiento de transferencia inválido.');
      const otherRef = movementRef(id === out ? incoming : out);
      const otherSnap = await tx.get(otherRef);
      if (!otherSnap.exists()) throw new Error('Transferencia incompleta; requiere conciliación.');
      const other = await decryptDoc(otherSnap.data(), key);
      const otherParsed = readMovement(other);
      if (other.transferId !== transferId || parsed.accountId === otherParsed.accountId ||
          parsed.amount !== otherParsed.amount || parsed.status !== otherParsed.status || data.fecha !== other.fecha ||
          parsed.type !== (id === out ? 'expense' : 'income') ||
          otherParsed.type !== (id === out ? 'income' : 'expense')) throw new Error('Transferencia inconsistente; requiere conciliación.');
      entries.push({ ref: otherRef, data: other, parsed: otherParsed });
    } else if (data.accountImpact == null && [data.categoria, data.category].some(v => typeof v === 'string' && v.trim().toLowerCase() === 'transferencia')) {
      throw new Error('Transferencia anterior sin vínculo verificable; requiere conciliación manual.');
    }
    const plan = planLifecycle(parsed.status, action);
    if (!plan.changed) return { changed: false, status: plan.target };
    const writes: { ref: Ref; data: DocumentData }[] = [];
    const effects: { movementId: string; accountId: string; amount: number; type: string; before?: number; after?: number }[] = [];
    for (const entry of entries) {
      let verifiedImpact = entry.data.accountImpact;
      const detail = { movementId: entry.ref.id, accountId: entry.parsed.accountId, amount: entry.parsed.amount / 100, type: entry.parsed.type };
      if (plan.factor === 1 && entry.data.lifecycleReversed !== true) throw new Error('Anulación anterior sin reversión verificable; requiere conciliación manual.');
      if (plan.factor !== 0 || action.kind === 'delete') {
        const account = await readAccount(tx, db, uid, entry.parsed.accountId, key, Boolean(payment));
        const impact = plan.factor === 0
          ? signedImpact(entry.parsed.amount, entry.parsed.type, account.accountType, account.loan)
          : impactFor(entry.data, entry.parsed, account, Boolean(transferId));
        if (payment && (entry.parsed.type === 'income' ? account.accountType !== 'deuda' || account.debt?.ref.id !== payment.debtId : account.accountType !== 'credito')) throw new Error('Cuentas de pago inconsistentes.');
        verifiedImpact = impact;
        const result = await prepareAccountWrites(account, impact, plan.factor, key, action.kind === 'delete' ? -1 : 0, payment && entry.parsed.type === 'income' ? payment.interest * plan.factor : 0);
        writes.push(...result.writes);
        effects.push({ ...detail, before: account.balance / 100, after: result.after });
      } else {
        effects.push(detail);
      }
      if (action.kind !== 'delete') {
        writes.push({ ref: entry.ref, data: await encryptDoc(canonicalizeMovement({ ...entry.data, reconciliationStatus: plan.target, estadoConciliacion: plan.target,
          ...(verifiedImpact != null ? { accountImpact: verifiedImpact } : {}), lifecycleReversed: plan.target === 'anulado', fechaActualizacion: at }), key) });
      }
    }
    if (payment?.interestOnly && plan.factor !== 0) {
      const target = await readAccount(tx, db, uid, payment.targetId, key, true);
      if (target.accountType !== 'deuda' || target.debt?.ref.id !== payment.debtId) throw new Error('Vinculación de pago inconsistente.');
      const extra = await prepareAccountWrites(target, signedImpact(0, 'income', 'deuda', target.loan), 1, key, 0, payment.interest * plan.factor);
      writes.push(...extra.writes);
    }
    if (goalContribution) {
      const currentSaved = moneyCents(goalContribution.goal.currentSaved ?? 0, 'Saldo de la meta');
      const nextSaved = currentSaved + goalContribution.amount * plan.factor;
      if (!Number.isSafeInteger(nextSaved) || nextSaved < 0) throw new Error('La reversión dejaría un saldo de meta inválido.');
      const history = Array.isArray(goalContribution.goal.history) ? goalContribution.goal.history : [];
      const updatedHistory = history.map((entry: any) => entry?.id === goalContribution!.id && entry?.movementId === ref.id
        ? { ...entry, reconciliationStatus: action.kind === 'delete' ? 'eliminado' : plan.target }
        : entry);
      writes.push({ ref: goalContribution.goalRef, data: await encryptDoc({ ...goalContribution.goal, currentSaved: nextSaved / 100, history: updatedHistory }, key) });
      writes.push({ ref: goalContribution.markerRef, data: await encryptDoc({
        ...goalContribution.marker, status: action.kind === 'delete' ? 'eliminado' : plan.target
      }, key) });
    }
    if (new Set(writes.map(w => w.ref.path)).size !== writes.length) throw new Error('Documentos vinculados duplicados; requiere conciliación.');
    const history = await encryptDoc({ action: action.kind, previousStatus: parsed.status, nextStatus: plan.target, transferId, paymentId: payment?.id ?? null, goalContributionId: goalContribution?.id ?? null, effects, fechaCreacion: at }, key);
    // All reads, validation and encryption finish before any writes. A failed
    // commit leaves movements, accounts, linked debts and history untouched.
    for (const write of writes) tx.set(write.ref, write.data);
    if (action.kind === 'delete') for (const entry of entries) tx.delete(entry.ref);
    tx.set(action.kind === 'delete' && transferId ? doc(audit, 'deleted-transfer-' + transferId) : eventRef, history);
    return { changed: true, status: plan.target };
  });
}

