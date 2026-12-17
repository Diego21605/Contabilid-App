import { collection, getDocsFromServer, runTransaction, type Firestore } from 'firebase/firestore';
import { decryptDoc, encryptDoc, requireEncryptionKey } from '../security';
import { validateId } from '../domain/movementLifecycle';
import { readAccount } from './movementLifecycle';

/** Archive the account and its linked debt together. History remains untouched. */
export async function setFinancialAccountArchived(
  db: Firestore, uid: string, rawKey: CryptoKey | null, accountId: string, archived: boolean
): Promise<void> {
  const key = requireEncryptionKey(rawKey);
  validateId(uid, 'Usuario');
  validateId(accountId, 'Cuenta');

  // Debit documents may be encrypted, so inspect their decoded account IDs.
  // Execution also checks the account inside its transaction.
  if (archived) {
    const debits = await getDocsFromServer(collection(db, 'usuarios', uid, 'debitos_automaticos'));
    for (const snapshot of debits.docs) {
      const debit = await decryptDoc(snapshot.data(), key);
      if (debit.active === true && debit.accountId === accountId) {
        throw new Error('Pausa los débitos automáticos activos de esta cuenta antes de archivarla.');
      }
    }
  }

  await runTransaction(db, async tx => {
    const account = await readAccount(tx, db, uid, accountId, key, true, true);
    if (archived && account.balance !== 0) {
      throw new Error('La cuenta debe tener saldo cero. Liquida la obligación o mueve el saldo antes de archivarla.');
    }
    if (account.data.archived === archived && (!account.debt || account.debt.data.archived === archived)) return;
    const patch = { archived, archivedAt: archived ? new Date().toISOString() : null };
    const accountData = await encryptDoc({ ...account.data, ...patch }, key);
    const debtData = account.debt ? await encryptDoc({ ...account.debt.data, ...patch }, key) : null;
    tx.set(account.ref, accountData);
    if (account.debt && debtData) tx.set(account.debt.ref, debtData);
  });
}
