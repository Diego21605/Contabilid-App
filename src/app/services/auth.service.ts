import { Injectable, inject, Signal } from '@angular/core';
import { Auth, authState, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, User } from '@angular/fire/auth';
import { Observable } from 'rxjs';
import { deriveKeyFromGoogleUid } from '../../security';
import { toSignal } from '@angular/core/rxjs-interop';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  // Inyección de dependencia utilizando la función inject() recomendada en Angular moderno
  private auth: Auth = inject(Auth);
  private encryptionKeyCache: { uid: string; key: Promise<CryptoKey> } | null = null;

  // 1. Observable que emite el estado del usuario en tiempo real (activo/inactivo/nulo)
  public user$: Observable<User | null> = authState(this.auth);

  // 2. Signal de Angular que expone el usuario actual de forma síncrona y reactiva
  public currentUser: Signal<User | null | undefined> = toSignal(this.user$);

  constructor() {}

  /** Returns the same legacy key used by the React app without persisting it in the browser. */
  getEncryptionKey(user: User | null = this.auth.currentUser): Promise<CryptoKey> {
    if (!user) throw new Error('Usuario no autenticado para inicializar el cifrado.');
    if (this.encryptionKeyCache?.uid === user.uid) return this.encryptionKeyCache.key;

    const key = deriveKeyFromGoogleUid(user.uid).catch(error => {
      if (this.encryptionKeyCache?.uid === user.uid) this.encryptionKeyCache = null;
      throw error;
    });
    this.encryptionKeyCache = { uid: user.uid, key };
    return key;
  }

  /**
   * Registra un nuevo usuario en Firebase Auth con correo y contraseña.
   * @param email Correo electrónico del usuario
   * @param password Contraseña elegida
   */
  async register(email: string, password: string): Promise<User> {
    try {
      const userCredential = await createUserWithEmailAndPassword(this.auth, email, password);
      return userCredential.user;
    } catch (error) {
      console.error('Error en el registro de AuthService:', error);
      throw error;
    }
  }

  /**
   * Inicia sesión de un usuario existente con correo y contraseña.
   * @param email Correo electrónico del usuario
   * @param password Contraseña correspondiente
   */
  async login(email: string, password: string): Promise<User> {
    try {
      const userCredential = await signInWithEmailAndPassword(this.auth, email, password);
      return userCredential.user;
    } catch (error) {
      console.error('Error en el inicio de sesión de AuthService:', error);
      throw error;
    }
  }

  /**
   * Cierra la sesión activa del usuario actual.
   */
  async logout(): Promise<void> {
    try {
      await signOut(this.auth);
      this.encryptionKeyCache = null;
    } catch (error) {
      console.error('Error al cerrar sesión en AuthService:', error);
      throw error;
    }
  }
}
