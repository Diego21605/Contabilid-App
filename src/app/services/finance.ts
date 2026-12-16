import { Injectable, inject } from '@angular/core';
import {
  Firestore,
  collection,
  collectionData,
  doc,
  addDoc,
  runTransaction,
  deleteDoc
} from '@angular/fire/firestore';
import { Auth, authState, User } from '@angular/fire/auth';
import { Observable, from, of } from 'rxjs';
import { map, switchMap } from 'rxjs/operators';
import { decryptDoc, encryptDoc } from '../../security';
import { AuthService } from './auth.service';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null, auth: Auth) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export interface Cuenta {
  id?: string;
  nombre: string;
  tipo: 'deuda' | 'credito'; // Deuda (p.ej. tarjeta de crédito, préstamo) o Crédito/Activo (p.ej. efectivo, cuenta bancaria)
  saldo: number;
  fechaCreacion: string;
}

export interface Categoria {
  id?: string;
  nombre: string;
  tipo: 'ingreso' | 'egreso' | 'ambos';
  color?: string;
  fechaCreacion: string;
}

export interface Movimiento {
  id?: string;
  monto: number;
  tipo: 'ingreso' | 'egreso' | 'pago_deuda';
  categoria: string;
  descripcion: string;
  fecha: string;
  cuentaOrigenId?: string; // Cuenta de donde sale o entra el dinero
  cuentaDestinoDeudaId?: string; // Cuenta de deuda a la que se le realiza el pago (solo si tipo === 'pago_deuda')
  fechaCreacion: string;
}

export const calculateUpdatedAccountBalance = (
  currentSaldo: number,
  monto: number,
  tipoMovimiento: 'ingreso' | 'egreso' | 'pago_deuda' | 'income' | 'expense',
  accountType?: string
): number => {
  const isIncome = tipoMovimiento === 'ingreso' || tipoMovimiento === 'income';
  const isDebt = accountType === 'deuda';

  if (isDebt) {
    if (currentSaldo < 0) {
      return isIncome ? currentSaldo + monto : currentSaldo - monto;
    } else {
      return isIncome ? currentSaldo - monto : currentSaldo + monto;
    }
  } else {
    return isIncome ? currentSaldo + monto : currentSaldo - monto;
  }
};

@Injectable({
  providedIn: 'root'
})
export class FinanceService {
  private firestore: Firestore = inject(Firestore);
  private auth: Auth = inject(Auth);
  private authService = inject(AuthService);

  private observeEncryptedCollection<T extends { id?: string }>(
    user: User,
    path: string,
    compare: (left: T, right: T) => number
  ): Observable<T[]> {
    const reference = collection(this.firestore, path);
    return from(this.authService.getEncryptionKey(user)).pipe(
      switchMap(key => collectionData(reference, { idField: 'id' }).pipe(
        switchMap(documents => from(Promise.all(documents.map(async document => {
          const id = document['id'];
          const decrypted = await decryptDoc(document, key);
          return { ...decrypted, id } as T;
        })))),
        map(documents => documents.sort(compare))
      ))
    );
  }

  /**
    * Obtiene un Observable que emite las cuentas del usuario autenticado en tiempo real.
    */
  getCuentas(): Observable<Cuenta[]> {
    return authState(this.auth).pipe(
      switchMap(user => user
        ? this.observeEncryptedCollection<Cuenta>(user, `usuarios/${user.uid}/cuentas`, (a, b) => a.nombre.localeCompare(b.nombre))
        : of([])
      )
    );
  }

  /**
    * Crea una nueva cuenta (de crédito o de deuda) para el usuario autenticado.
    */
  async crearCuenta(cuenta: Omit<Cuenta, 'id' | 'fechaCreacion'>): Promise<string> {
    const user = this.auth.currentUser;
    if (!user) throw new Error('Usuario no autenticado para crear cuenta.');

    const path = `usuarios/${user.uid}/cuentas`;
    try {
      const cuentasRef = collection(this.firestore, path);
      const nuevaCuenta: Omit<Cuenta, 'id'> = {
        ...cuenta,
        fechaCreacion: new Date().toISOString()
      };

      const key = await this.authService.getEncryptionKey(user);
      const encrypted = await encryptDoc(nuevaCuenta, key);
      const docRef = await addDoc(cuentasRef, encrypted);
      return docRef.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path, this.auth);
      throw error;
    }
  }

  /**
    * Obtiene un Observable que emite las categorías personalizadas del usuario autenticado en tiempo real.
    */
  getCategorias(): Observable<Categoria[]> {
    return authState(this.auth).pipe(
      switchMap(user => user
        ? this.observeEncryptedCollection<Categoria>(user, `usuarios/${user.uid}/categorias`, (a, b) => a.nombre.localeCompare(b.nombre))
        : of([])
      )
    );
  }

  /**
    * Crea una nueva categoría para el usuario autenticado.
    */
  async crearCategoria(categoria: Omit<Categoria, 'id' | 'fechaCreacion'>): Promise<string> {
    const user = this.auth.currentUser;
    if (!user) throw new Error('Usuario no autenticado para crear categoría.');

    const path = `usuarios/${user.uid}/categorias`;
    try {
      const categoriasRef = collection(this.firestore, path);
      const nuevaCategoria: Omit<Categoria, 'id'> = {
        ...categoria,
        fechaCreacion: new Date().toISOString()
      };

      const key = await this.authService.getEncryptionKey(user);
      const encrypted = await encryptDoc(nuevaCategoria, key);
      const docRef = await addDoc(categoriasRef, encrypted);
      return docRef.id;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path, this.auth);
      throw error;
    }
  }

  /**
    * Obtiene un Observable que emite los movimientos del usuario autenticado en tiempo real ordenados por fecha descendente.
    */
  getMovimientos(): Observable<Movimiento[]> {
    return authState(this.auth).pipe(
      switchMap(user => user
        ? this.observeEncryptedCollection<Movimiento>(
          user,
          `usuarios/${user.uid}/movimientos`,
          (a, b) => Date.parse(b.fecha || b.fechaCreacion) - Date.parse(a.fecha || a.fechaCreacion)
        )
        : of([])
      )
    );
  }

  /**
    * Registra un movimiento transaccional de manera atómica, actualizando los saldos
    * de las cuentas correspondientes en Firestore.
    */
  async registrarMovimiento(movimiento: Omit<Movimiento, 'id' | 'fechaCreacion'>): Promise<void> {
    const user = this.auth.currentUser;
    if (!user) throw new Error('Usuario no autenticado para registrar movimientos.');

    const uid = user.uid;
    const path = `usuarios/${uid}/movimientos`;
    const key = await this.authService.getEncryptionKey(user);
    const movimientoConFecha: Omit<Movimiento, 'id'> = {
      ...movimiento,
      fechaCreacion: new Date().toISOString()
    };

    try {
      await runTransaction(this.firestore, async transaction => {
        const movimientosColRef = collection(this.firestore, path);
        const movimientoRef = doc(movimientosColRef);
        const accountChanges: Array<{ ref: ReturnType<typeof doc>; data: any }> = [];

        if (movimiento.tipo === 'ingreso' || movimiento.tipo === 'egreso') {
          if (!movimiento.cuentaOrigenId) throw new Error('Se requiere una cuenta para asociar este movimiento.');
          const cuentaRef = doc(this.firestore, `usuarios/${uid}/cuentas/${movimiento.cuentaOrigenId}`);
          const cuentaSnap = await transaction.get(cuentaRef);
          if (!cuentaSnap.exists()) throw new Error('La cuenta especificada no existe.');

          const cuentaData = await decryptDoc(cuentaSnap.data(), key);
          delete cuentaData.id;
          const nuevoSaldo = calculateUpdatedAccountBalance(cuentaData.saldo || 0, movimiento.monto, movimiento.tipo, cuentaData.tipo);
          accountChanges.push({ ref: cuentaRef, data: { ...cuentaData, saldo: nuevoSaldo } });
        }

        if (movimiento.tipo === 'pago_deuda') {
          if (!movimiento.cuentaOrigenId) throw new Error('Se requiere una cuenta de origen (de dónde sale el dinero) para el pago.');
          if (!movimiento.cuentaDestinoDeudaId) throw new Error('Se requiere especificar la cuenta de deuda a la que se abona.');

          const cuentaOrigenRef = doc(this.firestore, `usuarios/${uid}/cuentas/${movimiento.cuentaOrigenId}`);
          const cuentaDeudaRef = doc(this.firestore, `usuarios/${uid}/cuentas/${movimiento.cuentaDestinoDeudaId}`);
          const [origenSnap, deudaSnap] = await Promise.all([
            transaction.get(cuentaOrigenRef),
            transaction.get(cuentaDeudaRef)
          ]);
          if (!origenSnap.exists()) throw new Error('La cuenta de origen de pago no existe.');
          if (!deudaSnap.exists()) throw new Error('La cuenta de deuda especificada no existe.');

          const [origenData, deudaData] = await Promise.all([
            decryptDoc(origenSnap.data(), key),
            decryptDoc(deudaSnap.data(), key)
          ]);
          delete origenData.id;
          delete deudaData.id;

          const saldoOrigen = origenData.saldo || 0;
          const saldoDeuda = deudaData.saldo || 0;
          accountChanges.push(
            { ref: cuentaOrigenRef, data: { ...origenData, saldo: saldoOrigen - movimiento.monto } },
            { ref: cuentaDeudaRef, data: { ...deudaData, saldo: saldoDeuda < 0 ? saldoDeuda + movimiento.monto : saldoDeuda - movimiento.monto } }
          );
        }

        const encryptedWrites = await Promise.all([
          encryptDoc(movimientoConFecha, key),
          ...accountChanges.map(change => encryptDoc(change.data, key))
        ]);
        accountChanges.forEach((change, index) => transaction.set(change.ref, encryptedWrites[index + 1]));
        transaction.set(movimientoRef, encryptedWrites[0]);
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path, this.auth);
      throw error;
    }
  }

  /**
   * Elimina una cuenta de Firestore.
   */
  async eliminarCuenta(cuentaId: string): Promise<void> {
    const user = this.auth.currentUser;
    if (!user) throw new Error('Usuario no autenticado para eliminar cuenta.');
    const path = `usuarios/${user.uid}/cuentas/${cuentaId}`;
    try {
      const docRef = doc(this.firestore, path);
      await deleteDoc(docRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, path, this.auth);
      throw error;
    }
  }
}
