import test from 'node:test';
import assert from 'node:assert/strict';
import { mapSubscription } from '../src/application/subscriptionRepository.ts';

test('maps a legacy subscription with stable defaults', () => {
  assert.deepEqual(mapSubscription('sub-1', { cost: '12000', name: 'Otro servicio' }), {
    id: 'sub-1',
    name: 'Otro servicio',
    cost: 12000,
    dueDate: '',
    account: '',
    status: 'active',
    usage: 'Sí',
    priceIncreaseNote: '',
    fechaCreacion: undefined
  });
});

test('preserves subscription values and existing Netflix fallback', () => {
  assert.deepEqual(mapSubscription('sub-2', {
    name: 'Netflix Premium',
    cost: 25900,
    dueDate: '2026-12-20',
    account: 'Cuenta principal',
    status: 'paused',
    usage: 'A veces',
    fechaCreacion: '2026-12-01T10:00:00.000Z'
  }), {
    id: 'sub-2',
    name: 'Netflix Premium',
    cost: 25900,
    dueDate: '2026-12-20',
    account: 'Cuenta principal',
    status: 'paused',
    usage: 'A veces',
    priceIncreaseNote: 'Subió 15% desde enero.',
    fechaCreacion: '2026-12-01T10:00:00.000Z'
  });
});
