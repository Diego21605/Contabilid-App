// Test-only privileged provisioning. The "owner" emulator token must never
// be used outside the local Firestore emulator.
export async function provisionTestAccess(uid: string, active = true, authorized = true) {
  const host = process.env.FIRESTORE_EMULATOR_HOST;
  if (!host || !/^(127\.0\.0\.1|localhost):\d+$/.test(host)) {
    throw new Error('A local Firestore emulator is required.');
  }
  const response = await fetch('http://' + host + '/v1/projects/demo-contabilid-app/databases/(default)/documents/access_control/' + encodeURIComponent(uid), {
    method: 'PATCH',
    headers: { Authorization: 'Bearer owner', 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: { active: { booleanValue: active }, authorized: { booleanValue: authorized }, role: { stringValue: 'user' } } }),
  });
  if (!response.ok) throw new Error('Emulator provisioning failed: ' + response.status);
}
