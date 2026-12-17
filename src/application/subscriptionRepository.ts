import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  type Firestore,
  type Unsubscribe
} from 'firebase/firestore';
import { decryptDoc, secureAddDoc, secureUpdateDoc } from '../security';

export type SubscriptionStatus = 'active' | 'paused' | 'cancelled';
export type SubscriptionUsage = 'Sí' | 'No' | 'A veces';

export interface Subscription {
  id: string;
  name: string;
  cost: number;
  dueDate: string;
  account: string;
  status: SubscriptionStatus;
  usage: SubscriptionUsage;
  priceIncreaseNote: string;
  fechaCreacion: string;
}

export interface NewSubscription {
  name: string;
  cost: number;
  dueDate: string;
  account: string;
  status: SubscriptionStatus;
  usage: SubscriptionUsage;
  priceIncreaseNote: string;
}

export type SubscriptionChanges = Partial<Pick<Subscription, 'cost' | 'dueDate' | 'status' | 'usage'>>;

export interface SubscriptionRepository {
  subscribe(uid: string, key: CryptoKey, onItems: (items: Subscription[]) => void, onError: (error: Error) => void): Unsubscribe;
  create(uid: string, key: CryptoKey | null, subscription: NewSubscription): Promise<string>;
  update(uid: string, key: CryptoKey | null, id: string, changes: SubscriptionChanges): Promise<void>;
  remove(uid: string, id: string): Promise<void>;
}

export function mapSubscription(id: string, data: Record<string, unknown>): Subscription {
  const name = typeof data.name === 'string' ? data.name : '';
  const note = typeof data.priceIncreaseNote === 'string' && data.priceIncreaseNote
    ? data.priceIncreaseNote
    : name.toLowerCase().includes('netflix') ? 'Subió 15% desde enero.' : '';
  const status = data.status === 'paused' || data.status === 'cancelled' ? data.status : 'active';
  const usage = data.usage === 'No' || data.usage === 'A veces' ? data.usage : 'Sí';
  return {
    id,
    name,
    cost: Number(data.cost || 0),
    dueDate: typeof data.dueDate === 'string' ? data.dueDate : '',
    account: typeof data.account === 'string' ? data.account : '',
    status,
    usage,
    priceIncreaseNote: note,
    fechaCreacion: typeof data.fechaCreacion === 'string' ? data.fechaCreacion : ''
  };
}

export function createSubscriptionRepository(db: Firestore): SubscriptionRepository {
  return {
    subscribe(uid, key, onItems, onError) {
      const subscriptionsRef = collection(db, 'usuarios', uid, 'suscripciones');
      return onSnapshot(subscriptionsRef, snapshot => {
        void (async () => {
          try {
            const items = await Promise.all(snapshot.docs.map(async subscriptionDoc => {
              const rawData = subscriptionDoc.data();
              let data = rawData;
              try {
                data = await decryptDoc(rawData, key);
              } catch (error) {
                console.error('Error decrypting suscripcion ' + subscriptionDoc.id + ':', error);
              }
              return mapSubscription(subscriptionDoc.id, data as Record<string, unknown>);
            }));
            items.sort((a, b) =>
              new Date(a.fechaCreacion || '').getTime() - new Date(b.fechaCreacion || '').getTime()
            );
            onItems(items);
          } catch (error) {
            onError(error instanceof Error ? error : new Error(String(error)));
          }
        })();
      }, onError);
    },

    async create(uid, key, subscription) {
      const ref = await secureAddDoc(collection(db, 'usuarios', uid, 'suscripciones'), {
        ...subscription,
        fechaCreacion: new Date().toISOString()
      }, key);
      return ref.id as string;
    },

    async update(uid, key, id, changes) {
      await secureUpdateDoc(doc(db, 'usuarios', uid, 'suscripciones', id), null, changes, key);
    },

    async remove(uid, id) {
      await deleteDoc(doc(db, 'usuarios', uid, 'suscripciones', id));
    }
  };
}
