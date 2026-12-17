import test from 'node:test';
import assert from 'node:assert/strict';
import { initializeApp, deleteApp } from 'firebase/app';
import { connectAuthEmulator, getAuth, signInAnonymously } from 'firebase/auth';
import { collection, connectFirestoreEmulator, doc, getDoc, getFirestore, terminate } from 'firebase/firestore';
import { createSubscriptionRepository, type Subscription } from '../../src/application/subscriptionRepository';

const host = process.env.FIRESTORE_EMULATOR_HOST;
const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
if (!host || !authHost || !/^(127\\.0\\.1|localhost):\\d+$/.test(host) || !/^(127\\.0\\.1|localhost):\\d+$/.test(authHost)) {
  throw new Error('Solo emuladores locales.');
}

async function fixture() {
  const app = initializeApp({ projectId: 'demo-contabilid-app', apiKey: 'demo-api-key' }, crypto.randomUUID());
  const auth = getAuth(app);
  connectAuthEmulator(auth, 'http://' + authHost, { disableWarnings: true });
  const db = getFirestore(app);
  const [hostname, port] = host!.split(':');
  connectFirestoreEmulator(db, hostname, Number(port));
  try {
    const { user } = await signInAnonymously(auth);
    const response = await fetch('http://' + host + '/v1/projects/demo-contabilid-app/databases/(default)/documents/access_control/' + encodeURIComponent(user.uid), {
      method: 'PATCH',
      headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: { active: { booleanValue: true }, authorized: { booleanValue: true }, role: { stringValue: 'user' } } })
    });
    assert.ok(response.ok);
    return {
      db,
      uid: user.uid,
      close: async () => { await terminate(db); await deleteApp(app); }
    };
  } catch (error) {
    await terminate(db);
    await deleteApp(app);
    throw error;
  }
}

async function waitFor(predicate: () => boolean) {
  const deadline = Date.now() + 5000;
  while (!predicate()) {
    if (Date.now() >= deadline) throw new Error('Timed out waiting for subscription snapshot.');
    await new Promise(resolve => setTimeout(resolve, 25));
  }
}

test('subscription repository keeps CRUD encrypted and streams updates', async () => {
  const f = await fixture();
  const repository = createSubscriptionRepository(f.db);
  let items: Subscription[] = [];
  let listenerError: Error | null = null;
  const unsubscribe = repository.subscribe(f.uid, await import('../../src/security').then(m => m.deriveKeyFromGoogleUid(f.uid)),
    value => { items = value; }, error => { listenerError = error; });
  const key = await import('../../src/security').then(m => m.deriveKeyFromGoogleUid(f.uid));
  try {
    const id = await repository.create(f.uid, key, {
      name: 'Internet',
      cost: 120000,
      dueDate: '2026-12-20',
      account: 'Cuenta principal',
      status: 'active',
      usage: 'Sí',
      priceIncreaseNote: ''
    });
    await waitFor(() => items.some(item => item.id === id));
    const raw = await getDoc(doc(f.db, 'usuarios', f.uid, 'suscripciones', id));
    assert.equal(raw.data()?.isEncrypted, true);
    assert.equal(raw.data()?.name, undefined);
    assert.equal(items.find(item => item.id === id)?.cost, 120000);

    await repository.update(f.uid, key, id, { cost: 125000, usage: 'A veces' });
    await waitFor(() => items.find(item => item.id === id)?.cost === 125000);
    assert.equal(items.find(item => item.id === id)?.usage, 'A veces');

    await repository.remove(f.uid, id);
    await waitFor(() => !items.some(item => item.id === id));
    assert.equal(listenerError, null);
  } finally {
    unsubscribe();
    await f.close();
  }
});
