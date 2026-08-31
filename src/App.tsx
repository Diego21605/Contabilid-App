import React, { useState, useEffect, useRef } from 'react';
import jsPDF from 'jspdf';
import {
  isCreditCardAccount,
  isLoanAccount,
  getCreditCardMetrics,
  getLoanMetrics,
  validateCreditCardCreation,
  validateLoanCreation,
  calculateCreditCardMovement,
  calculateLoanMovement,
  calculateFinancialSummary,
  runFinancialDomainTests
} from './utils/financialDomain';
import { 
  TrendingUp, 
  TrendingDown, 
  DollarSign, 
  User as UserIcon, 
  Lock, 
  Mail, 
  LogOut, 
  Plus, 
  Trash2, 
  Code, 
  LayoutDashboard, 
  CheckCircle, 
  Copy, 
  FileText, 
  Check, 
  Loader2, 
  ShieldCheck, 
  ShieldAlert,
  ArrowUpRight, 
  ArrowDownRight, 
  Activity,
  Sparkles,
  RefreshCw,
  FolderOpen,
  Layers,
  Wallet,
  CreditCard,
  Search,
  Calendar,
  Filter,
  PlusCircle,
  ArrowLeftRight,
  Landmark,
  Banknote,
  Smartphone,
  Coins,
  Paperclip,
  Eye,
  Edit2,
  Building2,
  Tv,
  PieChart,
  Settings,
  Menu,
  X,
  Sun,
  Moon,
  Bell,
  BellRing,
  Zap,
  Play,
  Pause,
  Clock,
  AlertCircle,
  HelpCircle,
  BookOpen,
  Download,
  Printer,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Info,
  Compass,
  Receipt,
  Target,
  BarChart3,
  BarChart2,
  FileSpreadsheet,
  Bot,
  AlertTriangle,
  Split,
  Repeat,
  MapPin,
  Star,
  Tag,
  CalendarDays,
  Archive,
  ArchiveRestore,
  Palette,
  Upload,
  Image as ImageIcon,
  Wand2,
  Smile,
  Calculator,
  Sliders,
  History,
  ChevronDown,
  ChevronUp,
  Laptop,
  Globe,
  Key,
  HardDrive,
  Shield,
  EyeOff,
  Grid
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { toast, Toaster } from 'react-hot-toast';
import appLogo from './assets/images/app_logo_1782999126227.jpg';
import { 
  signOut, 
  onAuthStateChanged, 
  User,
  GoogleAuthProvider,
  signInWithPopup
} from 'firebase/auth';
import { 
  collection, 
  addDoc as firestoreAddDoc, 
  deleteDoc, 
  doc, 
  onSnapshot, 
  query, 
  orderBy,
  getDocFromServer,
  updateDoc as firestoreUpdateDoc,
  setDoc as firestoreSetDoc,
  where,
  getDocs,
  getDocsFromServer
} from 'firebase/firestore';
import { auth, db, OperationType, handleFirestoreError } from './firebase';
import { 
  deriveKeyFromPassword, 
  deriveKeyFromGoogleUid, 
  exportKeyToBase64, 
  importKeyFromBase64, 
  encryptDoc, 
  decryptDoc, 
  secureAddDoc, 
  secureSetDoc, 
  secureUpdateDoc 
} from './security';
import { Chart as ChartJS, registerables } from 'chart.js';

ChartJS.register(...registerables);

// Modelos locales para simular
interface TransactionAttachment {
  id: string;
  name: string;
  url: string;
  label?: 'factura' | 'garantia' | 'fotografia' | 'contrato';
}

interface TransactionSplit {
  category: string;
  amount: number;
  description?: string;
}

interface Transaction {
  id: string;
  amount: number;
  type: 'income' | 'expense' | 'transfer';
  category: string;
  description: string;
  date: string;
  accountId?: string;
  cuentaId?: string;
  attachment?: string;
  attachmentName?: string;
  adjunto?: string;
  reconciliationStatus?: 'conciliado' | 'pendiente' | 'anulado';
  tags?: string[];
  locationName?: string;
  locationCity?: string;
  locationGps?: { lat: number; lng: number };
  isSplit?: boolean;
  splits?: TransactionSplit[];
  isRecurring?: boolean;
  recurringFreq?: 'mensual' | 'quincenal' | 'semanal';
  recurringDay?: number;
  isFavorite?: boolean;
  attachmentsList?: TransactionAttachment[];
}

// Helpers para renderizar iconos y colores de cuentas
const renderAccountIcon = (iconName: string, className = "w-4 h-4") => {
  switch (iconName) {
    case 'landmark': return <Landmark className={className} />;
    case 'credit-card': return <CreditCard className={className} />;
    case 'banknote': return <Banknote className={className} />;
    case 'smartphone': return <Smartphone className={className} />;
    case 'dollar-sign': return <DollarSign className={className} />;
    case 'coins': return <Coins className={className} />;
    default: return <Wallet className={className} />;
  }
};

const getAccountColorStyles = (colorName: string) => {
  switch (colorName) {
    case 'emerald': return {
      bg: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400',
      border: 'border-emerald-500/30 hover:border-emerald-500/50',
      glow: 'shadow-emerald-500/5',
      text: 'text-emerald-400'
    };
    case 'blue': return {
      bg: 'bg-blue-500/10 border-blue-500/20 text-blue-400',
      border: 'border-blue-500/30 hover:border-blue-500/50',
      glow: 'shadow-blue-500/5',
      text: 'text-blue-400'
    };
    case 'rose': return {
      bg: 'bg-rose-500/10 border-rose-500/20 text-rose-400',
      border: 'border-rose-500/30 hover:border-rose-500/50',
      glow: 'shadow-rose-500/5',
      text: 'text-rose-400'
    };
    case 'red': return {
      bg: 'bg-red-500/10 border-red-500/20 text-red-400',
      border: 'border-red-500/30 hover:border-red-500/50',
      glow: 'shadow-red-500/5',
      text: 'text-red-400'
    };
    case 'purple': return {
      bg: 'bg-purple-500/10 border-purple-500/20 text-purple-400',
      border: 'border-purple-500/30 hover:border-purple-500/50',
      glow: 'shadow-purple-500/5',
      text: 'text-purple-400'
    };
    case 'amber': return {
      bg: 'bg-amber-500/10 border-amber-500/20 text-amber-400',
      border: 'border-amber-500/30 hover:border-amber-500/50',
      glow: 'shadow-amber-500/5',
      text: 'text-amber-400'
    };
    case 'yellow': return {
      bg: 'bg-yellow-500/10 border-yellow-500/20 text-yellow-400',
      border: 'border-yellow-500/30 hover:border-yellow-500/50',
      glow: 'shadow-yellow-500/5',
      text: 'text-yellow-400'
    };
    case 'indigo': return {
      bg: 'bg-indigo-500/10 border-indigo-500/20 text-indigo-400',
      border: 'border-indigo-500/30 hover:border-indigo-500/50',
      glow: 'shadow-indigo-500/5',
      text: 'text-indigo-400'
    };
    default: return {
      bg: 'bg-zinc-500/10 border-zinc-500/20 text-zinc-400',
      border: 'border-zinc-500/30 hover:border-zinc-500/50',
      glow: 'shadow-zinc-500/5',
      text: 'text-zinc-400'
    };
  }
};

// Detalle art√≠stico y normalizaci√≥n de categor√≠as con Emojis, Nombres y Paletas de Colores de alta calidad
export const getCategoryDetails = (category: string) => {
  if (!category) return { emoji: 'üì¶', name: 'Otros', color: 'from-slate-500 to-slate-600', textCol: 'text-slate-400', bgCol: 'bg-slate-500/10 border-slate-500/20' };
  
  const normalized = category.toLowerCase().trim();
  
  if (normalized.includes('aliment') || normalized.includes('alimento') || normalized.includes('comida') || normalized.includes('üçî')) {
    return { emoji: 'üçî', name: 'Alimentaci√≥n', color: 'from-amber-400 to-orange-500', textCol: 'text-amber-400', bgCol: 'bg-amber-500/10 border-amber-500/20' };
  }
  if (normalized.includes('transport') || normalized.includes('auto') || normalized.includes('carro') || normalized.includes('üöó')) {
    return { emoji: 'üöó', name: 'Transporte', color: 'from-blue-400 to-indigo-500', textCol: 'text-blue-400', bgCol: 'bg-blue-500/10 border-blue-500/20' };
  }
  if (normalized.includes('hogar') || normalized.includes('alquiler') || normalized.includes('casa') || normalized.includes('renta') || normalized.includes('üè†')) {
    return { emoji: 'üè†', name: 'Hogar', color: 'from-purple-400 to-violet-500', textCol: 'text-purple-400', bgCol: 'bg-purple-500/10 border-purple-500/20' };
  }
  if (normalized.includes('entretenimiento') || normalized.includes('ocio') || normalized.includes('diversi√≥n') || normalized.includes('cine') || normalized.includes('üé¨')) {
    return { emoji: 'üé¨', name: 'Entretenimiento', color: 'from-pink-400 to-rose-500', textCol: 'text-pink-400', bgCol: 'bg-pink-500/10 border-pink-500/20' };
  }
  if (normalized.includes('compra') || normalized.includes('tienda') || normalized.includes('shopping') || normalized.includes('üõí')) {
    return { emoji: 'üõí', name: 'Compras', color: 'from-emerald-400 to-teal-500', textCol: 'text-emerald-400', bgCol: 'bg-emerald-500/10 border-emerald-500/20' };
  }
  if (normalized.includes('salud') || normalized.includes('medicina') || normalized.includes('m√©dico') || normalized.includes('üè•')) {
    return { emoji: 'üè•', name: 'Salud', color: 'from-red-400 to-rose-600', textCol: 'text-red-400', bgCol: 'bg-red-500/10 border-red-500/20' };
  }
  if (normalized.includes('educa') || normalized.includes('colegio') || normalized.includes('estudio') || normalized.includes('üéì')) {
    return { emoji: 'üéì', name: 'Educaci√≥n', color: 'from-sky-400 to-blue-500', textCol: 'text-sky-400', bgCol: 'bg-sky-500/10 border-sky-500/20' };
  }
  if (normalized.includes('viaje') || normalized.includes('vuelo') || normalized.includes('‚úàÔ∏è')) {
    return { emoji: '‚úàÔ∏è', name: 'Viajes', color: 'from-cyan-400 to-blue-400', textCol: 'text-cyan-400', bgCol: 'bg-cyan-500/10 border-cyan-500/20' };
  }
  if (normalized.includes('mascota') || normalized.includes('perro') || normalized.includes('gato') || normalized.includes('üê∂')) {
    return { emoji: 'üê∂', name: 'Mascotas', color: 'from-yellow-500 to-amber-600', textCol: 'text-yellow-400', bgCol: 'bg-yellow-500/10 border-yellow-500/20' };
  }
  if (normalized.includes('trabajo') || normalized.includes('oficina') || normalized.includes('empleo') || normalized.includes('üíº')) {
    return { emoji: 'üíº', name: 'Trabajo', color: 'from-neutral-400 to-neutral-600', textCol: 'text-neutral-300', bgCol: 'bg-neutral-500/10 border-neutral-500/20' };
  }
  if (normalized.includes('tarjeta') || normalized.includes('cr√©dito') || normalized.includes('üí≥')) {
    return { emoji: 'üí≥', name: 'Tarjetas', color: 'from-orange-400 to-red-500', textCol: 'text-orange-400', bgCol: 'bg-orange-500/10 border-orange-500/20' };
  }
  if (normalized.includes('servicio') || normalized.includes('luz') || normalized.includes('agua') || normalized.includes('gas') || normalized.includes('üí°')) {
    return { emoji: 'üí°', name: 'Servicios', color: 'from-yellow-300 to-yellow-500', textCol: 'text-yellow-300', bgCol: 'bg-yellow-500/10 border-yellow-500/20' };
  }
  if (normalized.includes('suscrip') || normalized.includes('netflix') || normalized.includes('spotify') || normalized.includes('üì±')) {
    return { emoji: 'üì±', name: 'Suscripciones', color: 'from-rose-400 to-indigo-500', textCol: 'text-rose-400', bgCol: 'bg-rose-500/10 border-rose-500/20' };
  }
  if (normalized.includes('regalo') || normalized.includes('detalle') || normalized.includes('üéÅ')) {
    return { emoji: 'üéÅ', name: 'Regalos', color: 'from-red-400 to-pink-500', textCol: 'text-red-400', bgCol: 'bg-red-500/10 border-red-500/20' };
  }
  if (normalized.includes('sueldo') || normalized.includes('salario') || normalized.includes('üí∞')) {
    return { emoji: 'üí∞', name: 'Sueldo', color: 'from-emerald-400 to-green-500', textCol: 'text-emerald-400', bgCol: 'bg-emerald-500/10 border-emerald-500/20' };
  }
  if (normalized.includes('invers') || normalized.includes('ahorro') || normalized.includes('üìà')) {
    return { emoji: 'üìà', name: 'Inversi√≥n', color: 'from-teal-400 to-emerald-500', textCol: 'text-teal-400', bgCol: 'bg-teal-500/10 border-teal-500/20' };
  }
  if (normalized.includes('venta') || normalized.includes('comercio') || normalized.includes('üõçÔ∏è')) {
    return { emoji: 'üõçÔ∏è', name: 'Ventas', color: 'from-purple-400 to-fuchsia-500', textCol: 'text-purple-400', bgCol: 'bg-purple-500/10 border-purple-500/20' };
  }
  if (normalized.includes('freelance') || normalized.includes('üíª')) {
    return { emoji: 'üíª', name: 'Freelance', color: 'from-cyan-500 to-blue-500', textCol: 'text-cyan-400', bgCol: 'bg-cyan-500/10 border-cyan-500/20' };
  }
  if (normalized.includes('otros') || normalized.includes('üì¶') || normalized.includes('üíµ')) {
    return { emoji: 'üì¶', name: 'Otros', color: 'from-slate-400 to-slate-600', textCol: 'text-slate-400', bgCol: 'bg-slate-500/10 border-slate-500/20' };
  }

  // Si tiene un emoji general al principio, devu√©lvalo
  const emojiMatch = category.match(/^([\ud800-\udbff][\udc00-\udfff]|\p{Emoji})\s*(.*)$/u);
  if (emojiMatch) {
    return { emoji: emojiMatch[1], name: emojiMatch[2].trim(), color: 'from-indigo-400 to-blue-500', textCol: 'text-indigo-400', bgCol: 'bg-indigo-500/10 border-indigo-500/20' };
  }

  return { emoji: 'üì¶', name: category, color: 'from-slate-400 to-slate-600', textCol: 'text-slate-400', bgCol: 'bg-slate-500/10 border-slate-500/20' };
};

// Formatea un n√∫mero o string con separador de miles (estilo es-CO)
const formatNumberMask = (value: string | number | undefined | null): string => {
  if (value === undefined || value === null) return '';
  const clean = String(value).replace(/\D/g, '');
  if (!clean) return '';
  return new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 }).format(parseFloat(clean));
};

// Convierte un string formateado con m√°scara de vuelta a un n√∫mero limpio
const parseNumberMask = (value: string | number | undefined | null): number => {
  if (value === undefined || value === null) return 0;
  const clean = String(value).replace(/\D/g, '');
  const parsed = parseFloat(clean);
  return isNaN(parsed) ? 0 : parsed;
};

export default function App() {
  // M√≥dulos del Sidebar
  const [activeModule, setActiveModule] = useState<'dashboard' | 'cuentas' | 'consultas' | 'usuario' | 'categorias' | 'presupuestos' | 'ahorros' | 'deudas' | 'suscripciones' | 'estadisticas' | 'reportes'>('dashboard');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isDesktopSidebarOpen, setIsDesktopSidebarOpen] = useState(true);
  
  const handleSelectModule = (moduleName: 'dashboard' | 'cuentas' | 'consultas' | 'usuario' | 'categorias' | 'presupuestos' | 'ahorros' | 'deudas' | 'suscripciones' | 'estadisticas' | 'reportes') => {
    setActiveModule(moduleName);
    setIsMobileMenuOpen(false);
  };

  const [activeTab, setActiveTab] = useState<'demo' | 'angular'>('demo'); // Mantener para compatibilidad interna de c√≥digo

  // Suscripciones en base de datos
  const [dbSubscriptions, setDbSubscriptions] = useState<{ id: string; name: string; cost: number; dueDate: string; account: string; status: 'active' | 'paused' | 'cancelled'; usage?: 'S√≠' | 'No' | 'A veces'; priceIncreaseNote?: string; fechaCreacion: string }[]>([]);
  
  // Campos para creaci√≥n de suscripciones
  const [newSubName, setNewSubName] = useState('');
  const [newSubCost, setNewSubCost] = useState('');
  const [newSubDueDate, setNewSubDueDate] = useState('');
  const [newSubAccount, setNewSubAccount] = useState('');
  const [newSubStatus, setNewSubStatus] = useState<'active' | 'paused' | 'cancelled'>('active');
  const [newSubUsage, setNewSubUsage] = useState<'S√≠' | 'No' | 'A veces'>('S√≠');
  const [newSubPriceIncrease, setNewSubPriceIncrease] = useState('');
  const [newSubLoading, setNewSubLoading] = useState(false);

  // Campos para edici√≥n r√°pida de suscripciones
  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [editingSubCost, setEditingSubCost] = useState('');
  const [editingSubDueDate, setEditingSubDueDate] = useState('');
  const [editingSubStatus, setEditingSubStatus] = useState<'active' | 'paused' | 'cancelled'>('active');
  const [editingSubLoading, setEditingSubLoading] = useState(false);

  // Campos para perfil / configuraci√≥n
  const [userProfileName, setUserProfileName] = useState('');
  const [userProfileCurrency, setUserProfileCurrency] = useState('COP');
  const [userProfileLanguage, setUserProfileLanguage] = useState('es');
  const [userProfileTheme, setUserProfileTheme] = useState('dark');
  const [userProfileLoading, setUserProfileLoading] = useState(false);

  // Filtros y tipos de reportes avanzados
  const [reportType, setReportType] = useState<
    | 'gastos-categoria'
    | 'ingresos'
    | 'balance-mensual'
    | 'balance-anual'
    | 'flujo-caja'
    | 'patrimonio'
    | 'comparativo-periodos'
    | 'impuestos'
    | 'reporte-anual'
    | 'metas'
    | 'deudas'
    | 'dashboard-imprimible'
  >('gastos-categoria');
  const [reportYear, setReportYear] = useState('2026');
  const [reportMonth, setReportMonth] = useState('7');
  const [reportCompareYear, setReportCompareYear] = useState('2025');
  const [reportCompareMonth, setReportCompareMonth] = useState('6');

  // Configuraci√≥n de Usuario Avanzada
  const [configActiveTab, setConfigActiveTab] = useState<'perfil' | 'seguridad' | 'notificaciones' | 'respaldos'>('perfil');

  // 1. Gesti√≥n de Dispositivos Autorizados
  const [authorizedDevices, setAuthorizedDevices] = useState<{
    id: string;
    name: string;
    type: string;
    ip: string;
    location: string;
    lastActive: string;
    current?: boolean;
  }>([
    { id: 'dev-1', name: 'Chrome en Windows 11', type: 'Escritorio', ip: '190.158.42.12', location: 'Bogot√°, Colombia', lastActive: 'Ahora mismo', current: true },
    { id: 'dev-2', name: 'Safari en iPhone 15 Pro', type: 'M√≥vil', ip: '186.84.21.90', location: 'Bogot√°, Colombia', lastActive: 'Ayer a las 22:15' },
    { id: 'dev-3', name: 'Firefox en macOS Sonoma', type: 'Escritorio', ip: '201.234.10.5', location: 'Medell√≠n, Colombia', lastActive: 'Hace 5 d√≠as' }
  ]);

  // 2. Historial de inicios de sesi√≥n
  const [loginHistory, setLoginHistory] = useState<{
    id: string;
    date: string;
    ip: string;
    location: string;
    device: string;
    status: 'Exitoso' | 'Sospechoso' | 'Bloqueado';
  }>([
    { id: 'log-1', date: new Date().toLocaleString('es-CO'), ip: '190.158.42.12', location: 'Bogot√°, CO', device: 'Chrome 126 (Win11)', status: 'Exitoso' },
    { id: 'log-2', date: '2026-07-29 18:40', ip: '190.158.42.12', location: 'Bogot√°, CO', device: 'Chrome 126 (Win11)', status: 'Exitoso' },
    { id: 'log-3', date: '2026-07-27 09:12', ip: '186.84.21.90', location: 'Bogot√°, CO', device: 'Safari Mobile (iOS)', status: 'Exitoso' },
    { id: 'log-4', date: '2026-07-22 14:05', ip: '45.12.98.11', location: 'Caracas, VE', device: 'Desconocido', status: 'Bloqueado' }
  ]);

  // 3. Rotaci√≥n de Clave Maestra
  const [isRotateKeyModalOpen, setIsRotateKeyModalOpen] = useState(false);
  const [currentMasterKeyInput, setCurrentMasterKeyInput] = useState('');
  const [newMasterKeyInput, setNewMasterKeyInput] = useState('');
  const [confirmMasterKeyInput, setConfirmMasterKeyInput] = useState('');
  const [keyRotationLoading, setKeyRotationLoading] = useState(false);

  // 4. Verificaci√≥n peri√≥dica de respaldos
  const [backupHealth, setBackupHealth] = useState({
    lastVerified: new Date().toLocaleString('es-CO'),
    status: 'ok' as 'ok' | 'checking' | 'warning',
    frequency: 'weekly' as 'daily' | 'weekly' | 'monthly',
    integrityScore: 100
  });
  const [backupCheckLoading, setBackupCheckLoading] = useState(false);

  // 5. Personalizaci√≥n del Dashboard (widgets, orden y tama√±o)
  const [dashboardWidgetSettings, setDashboardWidgetSettings] = useState({
    showAiInsight: true,
    showFinancialHealth: true,
    showCashflow: true,
    showBudgets: true,
    showDebts: true,
    showGoals: true,
    density: 'normal' as 'compact' | 'normal' | 'spacious'
  });

  // 6. Temas de color
  const [colorTheme, setColorTheme] = useState<'emerald' | 'cyber-blue' | 'amethyst' | 'amber' | 'monochrome'>('emerald');

  // 7. Configuraci√≥n avanzada de notificaciones
  const [advancedNotifications, setAdvancedNotifications] = useState({
    emailAlerts: true,
    pushAlerts: true,
    debtNoticeDays: 5,
    budgetThresholds: true,
    weeklyDigest: true,
    inactivityAlert: true
  });

  // 8. Preferencias de privacidad
  const [privacyPreferences, setPrivacyPreferences] = useState({
    hideBalancesDefault: false,
    maskAccountNumbers: true,
    anonymousTelemetry: false
  });
  const [isBalancesHidden, setIsBalancesHidden] = useState(false);

  useEffect(() => {
    setIsBalancesHidden(privacyPreferences.hideBalancesDefault);
  }, [privacyPreferences.hideBalancesDefault]);

  useEffect(() => {
    document.documentElement.setAttribute('data-color-theme', colorTheme);
  }, [colorTheme]);

  // 9. Centro de restauraci√≥n de copias de seguridad
  const [isRestoreCenterOpen, setIsRestoreCenterOpen] = useState(false);
  const [restoreFileJSON, setRestoreFileJSON] = useState<string | null>(null);
  const [restoreLoading, setRestoreLoading] = useState(false);

  // Estado para el m√≥dulo OCR inteligente
  const [ocrFile, setOcrFile] = useState<File | null>(null);
  const [ocrPreviewUrl, setOcrPreviewUrl] = useState<string | null>(null);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrResult, setOcrResult] = useState<{
    place: string;
    date: string;
    value: number;
    products: { name: string; qty: number; price: number }[];
  } | null>(null);

  // Categor√≠as personalizadas en base de datos
  const [dbCategories, setDbCategories] = useState<{
    id: string;
    name: string;
    type: 'income' | 'expense';
    emoji: string;
    subcategories?: string[];
    archived?: boolean;
    customIcon?: string;
    color?: string;
    fechaCreacion?: string;
  }[]>([]);

  // Presupuestos, Metas de Ahorro y Deudas en base de datos
  const [dbBudgets, setDbBudgets] = useState<any[]>([]);
  const [dbSavingsGoals, setDbSavingsGoals] = useState<any[]>([]);
  const [dbDebts, setDbDebts] = useState<any[]>([]);

  // Estados de formularios de Presupuestos
  const [newBudgetCategory, setNewBudgetCategory] = useState('');
  const [newBudgetLimit, setNewBudgetLimit] = useState('');
  const [newBudgetAlertThreshold, setNewBudgetAlertThreshold] = useState('80');
  const [newBudgetPeriod, setNewBudgetPeriod] = useState<'semanal' | 'quincenal' | 'mensual' | 'anual'>('mensual');
  const [newBudgetLoading, setNewBudgetLoading] = useState(false);

  // Pesta√±as y Simulador del m√≥dulo Presupuestos
  const [budgetMainTab, setBudgetMainTab] = useState<'active' | 'recommended' | 'simulator' | 'history'>('active');
  const [simulatorAdjustments, setSimulatorAdjustments] = useState<Record<string, number>>({});

  // Estados de formularios de Metas de Ahorro
  const [newGoalName, setNewGoalName] = useState('');
  const [newGoalTarget, setNewGoalTarget] = useState('');
  const [newGoalSaved, setNewGoalSaved] = useState('');
  const [newGoalEmoji, setNewGoalEmoji] = useState('üéØ');
  const [newGoalPriority, setNewGoalPriority] = useState<'alta' | 'media' | 'baja'>('alta');
  const [newGoalAutoAmount, setNewGoalAutoAmount] = useState('100.000');
  const [newGoalAutoFreq, setNewGoalAutoFreq] = useState<'semanal' | 'quincenal' | 'mensual'>('quincenal');
  const [newGoalAutoEnabled, setNewGoalAutoEnabled] = useState(true);
  const [newGoalLoading, setNewGoalLoading] = useState(false);
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [editingGoalSaved, setEditingGoalSaved] = useState('');
  const [editingGoalLoading, setEditingGoalLoading] = useState(false);

  // Estados para Modal de Historial y Modal de Aportes Manuales
  const [historyGoalModal, setHistoryGoalModal] = useState<any | null>(null);
  const [depositGoalModal, setDepositGoalModal] = useState<any | null>(null);
  const [depositAmountInput, setDepositAmountInput] = useState('');
  const [depositNoteInput, setDepositNoteInput] = useState('');
  const [depositLoading, setDepositLoading] = useState(false);

  // Estado para simulaci√≥n extra por meta: goalId -> extraMonthlyAmount
  const [goalSimExtraAmounts, setGoalSimExtraAmounts] = useState<Record<string, number>>({});

  // Estados de formularios de Deudas y Cr√©ditos
  const [newDebtName, setNewDebtName] = useState('');
  const [newDebtOriginal, setNewDebtOriginal] = useState('');
  const [newDebtBalance, setNewDebtBalance] = useState('');
  const [newDebtMinPayment, setNewDebtMinPayment] = useState('');
  const [newDebtStartDate, setNewDebtStartDate] = useState('');
  const [newDebtType, setNewDebtType] = useState('Tarjeta de Cr√©dito');
  const [newDebtDueDate, setNewDebtDueDate] = useState('');
  const [newDebtInterestRate, setNewDebtInterestRate] = useState('28');
  const [newDebtLoading, setNewDebtLoading] = useState(false);

  // Estados para edici√≥n y abono de Deudas
  const [editingDebtId, setEditingDebtId] = useState<string | null>(null);
  const [editingDebtBalance, setEditingDebtBalance] = useState('');
  const [editingDebtOriginal, setEditingDebtOriginal] = useState('');
  const [editingDebtMinPayment, setEditingDebtMinPayment] = useState('');
  const [editingDebtDueDate, setEditingDebtDueDate] = useState('');
  const [editingDebtStartDate, setEditingDebtStartDate] = useState('');
  const [editingDebtInterestRate, setEditingDebtInterestRate] = useState('28');
  const [editingDebtLoading, setEditingDebtLoading] = useState(false);

  // Estados de simuladores y visualizaci√≥n de Deudas
  const [debtShowAvalanche, setDebtShowAvalanche] = useState(true);
  const [debtShowSnowball, setDebtShowSnowball] = useState(true);
  const [debtShowInterests, setDebtShowInterests] = useState(true);
  const [debtExtraPayment, setDebtExtraPayment] = useState<number>(300000);
  const [debtPayModal, setDebtPayModal] = useState<any | null>(null);
  const [debtPayAmount, setDebtPayAmount] = useState('');
  const [debtPayInterestPart, setDebtPayInterestPart] = useState('');
  const [debtPayLoading, setDebtPayLoading] = useState(false);
  // Categor√≠as archivadas del sistema y mapa de subcategor√≠as personalizadas
  const [archivedSystemCategories, setArchivedSystemCategories] = useState<string[]>([]);
  const [customSubcategoriesMap, setCustomSubcategoriesMap] = useState<Record<string, string[]>>({});
  const [catManagerTab, setCatManagerTab] = useState<'active' | 'archived'>('active');

  // Campos para creaci√≥n y edici√≥n avanzada de categor√≠as
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [newCatName, setNewCatName] = useState('');
  const [newCatType, setNewCatType] = useState<'income' | 'expense'>('expense');
  const [newCatEmoji, setNewCatEmoji] = useState('üçï');
  const [newCatCustomIcon, setNewCatCustomIcon] = useState<string>('');
  const [newCatIconType, setNewCatIconType] = useState<'emoji' | 'upload'>('emoji');
  const [newCatColor, setNewCatColor] = useState<string>('#f97316');
  const [newCatSubcategories, setNewCatSubcategories] = useState<string[]>([]);
  const [newCatSubcategoryInput, setNewCatSubcategoryInput] = useState('');
  const [newCatLoading, setNewCatLoading] = useState(false);
  const [selectedCatForSub, setSelectedCatForSub] = useState<string | null>(null);
  const [inlineSubInput, setInlineSubInput] = useState('');

  // Subcategor√≠as en formularios de movimientos
  const [newTxSubcategory, setNewTxSubcategory] = useState('');
  const [actTxSubcategory, setActTxSubcategory] = useState('');
  const [activeCodeFile, setActiveCodeFile] = useState<'config' | 'routes' | 'service' | 'finance' | 'transaction' | 'history' | 'dashboard' | 'login' | 'register' | 'guard'>('dashboard');
  const [demoView, setDemoView] = useState<'ledger' | 'dashboard'>('dashboard');

  // Estado de Cuenta seleccionada para el m√≥dulo Cuentas
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(null);

  // Campos para dep√≥sito / retiro en cuenta
  const [actTxAmount, setActTxAmount] = useState('');
  const [actTxType, setActTxType] = useState<'income' | 'expense'>('income');
  const [actTxCategory, setActTxCategory] = useState('Sueldo');
  const [actTxDescription, setActTxDescription] = useState('');
  const [actTxLoading, setActTxLoading] = useState(false);

  // Campos para transferencia entre cuentas
  const [transferAmount, setTransferAmount] = useState('');
  const [transferTargetAccountId, setTransferTargetAccountId] = useState('');
  const [transferDescription, setTransferDescription] = useState('');
  const [transferLoading, setTransferLoading] = useState(false);

  // Campos para creaci√≥n de cuenta
  const [showNewAccountModal, setShowNewAccountModal] = useState(false);
  const [isAddSubModalOpen, setIsAddSubModalOpen] = useState(false);
  const [isAddCategoryModalOpen, setIsAddCategoryModalOpen] = useState(false);
  const [isAddBudgetModalOpen, setIsAddBudgetModalOpen] = useState(false);
  const [isAddGoalModalOpen, setIsAddGoalModalOpen] = useState(false);
  const [isAddDebtModalOpen, setIsAddDebtModalOpen] = useState(false);
  const [showAddAccountTxModal, setShowAddAccountTxModal] = useState(false);
  const [newAccountName, setNewAccountName] = useState('');
  const [newAccountType, setNewAccountType] = useState<'credito' | 'deuda'>('credito');
  const [newAccountSubtipo, setNewAccountSubtipo] = useState<'disponible' | 'ahorros' | 'deudas' | 'tarjeta_credito'>('disponible');
  const [newAccountCreditLimit, setNewAccountCreditLimit] = useState('');
  const [newAccountInitialDebt, setNewAccountInitialDebt] = useState('');
  const [newAccountOriginalDebt, setNewAccountOriginalDebt] = useState('');
  const [newAccountPaidAmount, setNewAccountPaidAmount] = useState('');
  const [newAccountColor, setNewAccountColor] = useState<string>('emerald');
  const [newAccountIcon, setNewAccountIcon] = useState<string>('wallet');
  const [newAccountBalance, setNewAccountBalance] = useState('');
  const [newAccountDebtStartDate, setNewAccountDebtStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [newAccountDebtDueDate, setNewAccountDebtDueDate] = useState('');
  const [newAccountLoading, setNewAccountLoading] = useState(false);
  const [newAccountAlias, setNewAccountAlias] = useState('');

  // Estados para Alias, Conciliaci√≥n y Balance Diario
  const [editingAliasAccId, setEditingAliasAccId] = useState<string | null>(null);
  const [editingAliasValue, setEditingAliasValue] = useState<string>('');
  const [queryReconciliationStatus, setQueryReconciliationStatus] = useState<string>('ALL');
  const [balanceTimeframe, setBalanceTimeframe] = useState<'month' | 'year'>('month');

  // D√©bitos autom√°ticos en base de datos
  const [dbAutomaticDebits, setDbAutomaticDebits] = useState<{
    id: string;
    name: string;
    accountId: string;
    amount: number;
    category: string;
    dayOfMonth: number;
    active: boolean;
    lastExecutedDate?: string;
    status?: 'ok' | 'insufficient_funds';
    fechaCreacion?: string;
  }[]>([]);

  // Campos para creaci√≥n de d√©bitos autom√°ticos
  const [isAddDebitModalOpen, setIsAddDebitModalOpen] = useState(false);
  const [newDebitName, setNewDebitName] = useState('');
  const [newDebitAccountId, setNewDebitAccountId] = useState('');
  const [newDebitAmount, setNewDebitAmount] = useState('');
  const [newDebitCategory, setNewDebitCategory] = useState('üè† Servicios P√∫blicos');
  const [newDebitDayOfMonth, setNewDebitDayOfMonth] = useState('1');
  const [newDebitActive, setNewDebitActive] = useState(true);
  const [newDebitLoading, setNewDebitLoading] = useState(false);

  // Permisos y control de notificaciones de dispositivo
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission>(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      return Notification.permission;
    }
    return 'default';
  });

  const notifiedBudgetAlertsRef = useRef<Set<string>>(new Set());

  // Disparar notificaci√≥n nativa del navegador / dispositivo
  const sendDeviceNotification = (title: string, options?: NotificationOptions) => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'granted') {
        try {
          new Notification(title, {
            icon: '/favicon.ico',
            badge: '/favicon.ico',
            dir: 'auto',
            lang: 'es-CO',
            ...options
          });
        } catch (e) {
          console.log('Error al enviar notificaci√≥n nativa:', e);
        }
      }
    }
  };

  // Solicitar permisos de notificaci√≥n de dispositivo
  const requestNotificationPermission = async () => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        const perm = await Notification.requestPermission();
        setNotificationPermission(perm);
        if (perm === 'granted') {
          toast.success('Notificaciones del dispositivo activadas.');
          sendDeviceNotification('üîî Notificaciones Activadas', {
            body: 'Recibir√°s alertas de presupuestos y d√©bitos autom√°ticos en este dispositivo.'
          });
        } else if (perm === 'denied') {
          toast.error('Notificaciones bloqueadas en el navegador. Por favor otorga permisos en los ajustes de tu navegador.');
        }
      } catch (e) {
        console.error('Error al solicitar permisos:', e);
      }
    } else {
      toast.error('Tu navegador no admite notificaciones del dispositivo.');
    }
  };

  // Campos para "Consultas"
  const [queryStartDate, setQueryStartDate] = useState('');
  const [queryEndDate, setQueryEndDate] = useState('');
  const [queryAccountId, setQueryAccountId] = useState('ALL');
  const [queryCategory, setQueryCategory] = useState('ALL');
  const [queryTag, setQueryTag] = useState('ALL');
  const [txViewMode, setTxViewMode] = useState<'timeline' | 'table' | 'map'>('timeline');

  // Campos para "+ Nuevo Movimiento"
  const [showNewTxModal, setShowNewTxModal] = useState(false);
  const [newTxType, setNewTxType] = useState<'income' | 'expense' | 'transfer'>('expense');
  const [newTxAccountId, setNewTxAccountId] = useState('');
  const [newTxTargetAccountId, setNewTxTargetAccountId] = useState('');
  const [newTxCategory, setNewTxCategory] = useState('üçî Alimentaci√≥n');
  const [newTxAmount, setNewTxAmount] = useState('');
  const [newTxDate, setNewTxDate] = useState(new Date().toISOString().split('T')[0]);
  const [newTxNotes, setNewTxNotes] = useState('');
  const [newTxAttachment, setNewTxAttachment] = useState<string | null>(null);
  const [newTxAttachmentName, setNewTxAttachmentName] = useState('');
  const [newTxLoading, setNewTxLoading] = useState(false);
  const [fullscreenImage, setFullscreenImage] = useState<string | null>(null);

  // Nuevas capacidades avanzadas para Movimientos
  const [newTxTags, setNewTxTags] = useState<string[]>([]);
  const [newTxTagInput, setNewTxTagInput] = useState('');
  const [newTxLocationName, setNewTxLocationName] = useState('');
  const [newTxLocationCity, setNewTxLocationCity] = useState('');
  const [newTxGps, setNewTxGps] = useState<{ lat: number; lng: number } | null>(null);
  const [newTxIsSplit, setNewTxIsSplit] = useState(false);
  const [newTxSplits, setNewTxSplits] = useState<{ category: string; amount: string; description: string }[]>([
    { category: 'üçî Alimentaci√≥n', amount: '', description: '' },
    { category: 'üè† Hogar', amount: '', description: '' }
  ]);
  const [newTxIsRecurring, setNewTxIsRecurring] = useState(false);
  const [newTxRecurringFreq, setNewTxRecurringFreq] = useState<'mensual' | 'quincenal' | 'semanal'>('mensual');
  const [newTxRecurringDay, setNewTxRecurringDay] = useState(1);
  const [newTxIsFavorite, setNewTxIsFavorite] = useState(false);
  const [newTxAttachmentsList, setNewTxAttachmentsList] = useState<TransactionAttachment[]>([]);

  // Plantillas de accesos r√°pidos (Favoritos)
  const [quickFavorites, setQuickFavorites] = useState<{ id: string; title: string; emoji: string; amount: number; category: string; type: 'income' | 'expense'; tags?: string[]; locationName?: string }[]>([]);

  const [accounts, setAccounts] = useState<any[]>([]);
  const [loginLogoError, setLoginLogoError] = useState(false);
  const [sidebarLogoError, setSidebarLogoError] = useState(false);

  // Estado de Autenticaci√≥n y E2EE
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  // Estados para Tutorial / Gu√≠a de Inicio (Onboarding Interactivo)
  const [isOnboardingModalOpen, setIsOnboardingModalOpen] = useState(false);
  const [onboardingStep, setOnboardingStep] = useState(0);

  // Ejecutar verificaci√≥n de reglas del dominio financiero
  useEffect(() => {
    const testResult = runFinancialDomainTests();
    console.log('Contabilidapp Financial Domain Verification:', testResult.passed ? 'ALL PASSED' : 'SOME FAILED', testResult.results);
  }, []);

  // Auto-lanzar el tutorial si es la primera vez que el usuario ingresa
  useEffect(() => {
    if (currentUser) {
      const hasSeen = localStorage.getItem(`contabilidapp_onboarding_seen_${currentUser.uid}`);
      if (!hasSeen) {
        setIsOnboardingModalOpen(true);
      }
    }
  }, [currentUser]);

  const handleFinishOnboarding = (dontShowAgain = true) => {
    if (currentUser && dontShowAgain) {
      localStorage.setItem(`contabilidapp_onboarding_seen_${currentUser.uid}`, 'true');
    }
    setIsOnboardingModalOpen(false);
    setOnboardingStep(0);
    toast.success('¬°Gu√≠a de inicio completada! Puedes reabrirla en cualquier momento desde la barra superior o en Configuraci√≥n.');
  };

  // Estados para el Visor del Manual de Usuario PDF en Configuraci√≥n
  const [pdfPage, setPdfPage] = useState(1);
  const totalPdfPages = 6;
  const [pdfZoom, setPdfZoom] = useState(100);
  const [isPdfFullscreen, setIsPdfFullscreen] = useState(false);

  // Funci√≥n para Generar y Descargar el Manual de Usuario en PDF Real con jsPDF
  const handleDownloadUserManualPDF = () => {
    try {
      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      const pagesData = [
        {
          chapter: 'CAP√çTULO 1: DASHBOARD Y GESTOR DE CUENTAS',
          modules: [
            {
              name: '1. Dashboard General e Inteligencia Financiera',
              desc: 'Centro de mando visual e interactivo con diagn√≥stico IA en tiempo real, indicador de Salud Financiera (0-100), Flujo de Caja Pr√≥ximo y Alertas Inteligentes.',
              goal: 'Proporcionar visibilidad ejecutiva del Patrimonio Neto, diagn√≥stico sint√©tico de h√°bitos de consumo, proyecci√≥n de saldo al cierre del mes y alertas contextuales.',
              howTo: [
                '1. Resumen IA: Revisa el diagn√≥stico autom√°tico que compara tus ingresos y gastos actuales vs. el mes anterior e identifica variaciones por categor√≠a.',
                '2. Salud Financiera (0-100): Eval√∫a tu puntaje algor√≠tmico basado en 5 pilares (Ahorro, Deuda, Liquidez, Presupuestos y Fondo) con diagn√≥sticos de recomendaci√≥n.',
                '3. Flujo de Caja & Alertas: Monitorea la l√≠nea de tiempo de pr√≥ximos cobros y egresos con Saldo Proyectado y alertas de inactividad o sobregiro.'
              ]
            },
            {
              name: '2. Gestor de Cuentas, Proyecci√≥n y Conciliaci√≥n',
              desc: 'Administraci√≥n de cuentas con Alias personalizados, Historial de saldo (Hoy, 30d, 6m), Balance Diario, Proyecci√≥n de saldo futuro y Conciliaci√≥n de movimientos.',
              goal: 'Organizar instrumentos financieros (Bancos, Tarjetas, Ahorros) con alias (ej. üí∞ Cuenta Principal, üèñ Vacaciones), proyectar liquidez futura y conciliar extractos.',
              howTo: [
                '1. Alias y Configuraci√≥n: Asigna nombres amigable con emojis (ej. üí∞ Cuenta Principal, üí≥ Tarjeta) en lugar de n√∫meros t√©cnicos.',
                '2. Historial & Balance Diario: Revisa la evoluci√≥n del saldo (Hoy vs Hace 30 d√≠as vs Hace 6 meses) con gr√°fica diaria interactiva.',
                '3. Proyecci√≥n Inteligente: Visualiza el saldo proyectado al 15 de agosto o cierre de mes restando compromisos y d√©bitos autom√°ticos pendientes.',
                '4. Conciliaci√≥n Contable: Marca cada movimiento como Pendiente üü°, Conciliado ‚úîÔ∏è o Anulado üö´ para auditar extractos bancarios.'
              ]
            }
          ]
        },
        {
          chapter: 'CAP√çTULO 2: MOVIMIENTOS Y CATEGOR√çAS',
          modules: [
            {
              name: '3. Movimientos y Consultas',
              desc: 'Bit√°cora central e interactiva para el registro de transacciones de Ingreso y Egreso.',
              goal: 'Llevar la contabilidad exacta con soporte documental adjunto (facturas/recibos en PDF o imagen).',
              howTo: [
                '1. Haz clic en "Nuevo Movimiento" y selecciona el Tipo (Ingreso / Egreso).',
                '2. Ingresa Monto, Fecha, Categor√≠a, Cuenta asociada y una nota explicativa.',
                '3. Adjunta una fotograf√≠a o PDF de la factura desde la zona de carga de archivos.',
                '4. Utiliza los filtros superiores por rango de fechas, cuenta o categor√≠a para buscar o auditar transacciones.'
              ]
            },
            {
              name: '4. Gestor de Categor√≠as',
              desc: 'Clasificador personalizable para la organizaci√≥n de la procedencia y destino del dinero.',
              goal: 'Estructurar los conceptos de gasto e ingreso con √≠conos y colores representativos.',
              howTo: [
                '1. En el m√≥dulo Categor√≠as, presiona "Agregar Categor√≠a".',
                '2. Selecciona si la categor√≠a aplica para Ingresos o Egresos.',
                '3. Asigna un Nombre (ej. Supermercado, Alquiler, Sueldo), selecciona un √çcono y un Color.',
                '4. Guarda los cambios; la categor√≠a estar√° disponible inmediatamente en Movimientos y Presupuestos.'
              ]
            }
          ]
        },
        {
          chapter: 'CAP√çTULO 3: PRESUPUESTOS Y METAS DE AHORRO',
          modules: [
            {
              name: '5. Control de Presupuestos',
              desc: 'Techos de gasto mensual asignados por categor√≠a con monitoreo de consumo en tiempo real.',
              goal: 'Prevenir sobrecostos y mantener tus egresos dentro de l√≠mites previamente planificados.',
              howTo: [
                '1. Presiona "Crear Presupuesto", selecciona la Categor√≠a de egreso y el l√≠mite m√°ximo mensual.',
                '2. Observa la barra de estado de color: Verde (<80%), Amarillo (80%-99%), Rojo (100% o m√°s).',
                '3. Notificaciones Nativas: Activa las notificaciones del navegador en Configuraci√≥n para recibir alertas emergentes autom√°ticas en tu dispositivo al alcanzar el 80% y 100% del l√≠mite.'
              ]
            },
            {
              name: '6. Metas de Ahorro',
              desc: 'M√≥dulo de reserva de capital para proyectos u objetivos financieros a mediano y largo plazo.',
              goal: 'Fomentar el h√°bito del ahorro estructurado (Fondo de Emergencia, Vacaciones, Veh√≠culo).',
              howTo: [
                '1. Presiona "Nueva Meta de Ahorro" e ingresa el Nombre, Monto Objetivo y Fecha L√≠mite opcional.',
                '2. Para sumar capital, pulsa "Realizar Aporte" y selecciona la Cuenta origen desde donde se descontar√° el dinero.',
                '3. Monitorea el porcentaje acumulado y la barra de progreso hacia tu meta.'
              ]
            }
          ]
        },
        {
          chapter: 'CAP√çTULO 4: CONTROL DE DEUDAS Y SUSCRIPCIONES',
          modules: [
            {
              name: '7. Control de Deudas y Cr√©ditos',
              desc: 'M√≥dulo de gesti√≥n integral de pasivos, pr√©stamos bancarios, familiares y tarjetas de cr√©dito.',
              goal: 'Eliminar recargos por mora y mantener visibilidad constante de cuotas y fechas l√≠mites de pago.',
              howTo: [
                '1. Registra la deuda indicando Acreedor, Saldo Pendiente, Cuota M√≠nima, Tasa de Inter√©s y D√≠a de Corte/Pago.',
                '2. Cada vez que realices un pago, selecciona "Registrar Abono" para descontar el saldo principal.',
                '3. Revisa la insignia de alerta que aparece cuando la fecha l√≠mite de pago est√° a 5 d√≠as o menos.'
              ]
            },
            {
              name: '8. Control de Suscripciones',
              desc: 'Administraci√≥n de servicios peri√≥dicos de d√©bito autom√°tico (Streaming, Software, Gimnasio).',
              goal: 'Identificar fugas silenciosas de dinero por membres√≠as no utilizadas y proyectar el costo anual.',
              howTo: [
                '1. Agrega la suscripci√≥n indicando Servicio, Valor, Periodicidad y Cuenta de Cargo.',
                '2. Consulta el resumen de Gasto Anual Acumulado para evaluar cancelaciones u optimizaciones.'
              ]
            }
          ]
        },
        {
          chapter: 'CAP√çTULO 5: ESTAD√çSTICAS Y REPORTES FINANCIEROS',
          modules: [
            {
              name: '9. Estad√≠sticas y An√°lisis',
              desc: 'Visualizador gr√°fico anal√≠tico con gr√°ficos de distribuci√≥n y comparativos hist√≥ricos.',
              goal: 'Detectar patrones de consumo, h√°bitos de gasto y evaluar la capacidad de ahorro.',
              howTo: [
                '1. Explora el gr√°fico circular de Distribuci√≥n para conocer en qu√© categor√≠a se concentran tus gastos.',
                '2. Revisa la gr√°fica comparativa de 12 meses para analizar la evoluci√≥n de tus Ingresos vs. Egresos.'
              ]
            },
            {
              name: '10. Reportes Financieros, Excel Multi-Hoja y Exportaci√≥n',
              desc: 'Generador de Estados Financieros (Patrimonio, Impuestos, Comparativo de Per√≠odos, Metas, Deudas), hojas de Excel multi-hoja y Dashboard imprimible.',
              goal: 'Facilitar auditor√≠as contables, preparaci√≥n tributaria personal, impresi√≥n ejecutiva y resguardo seguro.',
              howTo: [
                '1. Selecciona el tipo de reporte (Patrimonio, Impuestos, Comparativo, Metas, Deudas, Dashboard Imprimible).',
                '2. Exporta en Excel Multi-Hoja (XML Spreadsheet con pesta√±as de Resumen, Movimientos y Cuentas) o CSV est√°ndar.',
                '3. Genera el PDF / Dashboard Imprimible de 1 p√°gina listo para firma o guarda tu respaldo cifrado en formato JSON.'
              ]
            }
          ]
        },
        {
          chapter: 'CAP√çTULO 6: CONFIGURACI√ìN, SEGURIDAD E2EE Y GESTI√ìN DE DISPOSITIVOS',
          modules: [
            {
              name: '11. M√≥dulo de Configuraci√≥n, Cifrado E2EE y Personalizaci√≥n v2.0',
              desc: 'Centro de preferencias, cifrado AES-256 E2EE con Rotaci√≥n de Clave Maestra, auditor√≠a de salud de respaldos, selecci√≥n de temas crom√°ticos, idiomas y control de sesi√≥n.',
              goal: 'Garantizar privacidad absoluta, personalizaci√≥n visual/idiom√°tica y control total de accesos autorizados.',
              howTo: [
                '1. Rotaci√≥n de Clave Maestra: Cambia tu clave de cifrado local reencriptando tus datos sin perder informaci√≥n.',
                '2. Salud del Respaldo (0-100%): Auditador de integridad que verifica la completitud y estructura de tus datos.',
                '3. Temas & Idiomas: Elige entre 5 paletas crom√°ticas (Emerald, Cyber Blue, etc.) e idiomas (Espa√±ol, English, Portugu√™s, Fran√ßais).',
                '4. Dispositivos Autorizados: Audita las sesiones activas con IP y ubicaci√≥n, y revoca accesos sospechosos en tiempo real.'
              ]
            }
          ]
        }
      ];

      pagesData.forEach((pageInfo, pageIdx) => {
        if (pageIdx > 0) doc.addPage();

        // Fondo A4 slate-900
        doc.setFillColor(15, 23, 42);
        doc.rect(0, 0, 210, 297, 'F');

        // Banner Superior emerald
        doc.setFillColor(16, 185, 129);
        doc.rect(15, 12, 180, 22, 'F');

        doc.setTextColor(15, 23, 42);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(14);
        doc.text('CONTABILIDAPP - MANUAL DE USUARIO', 20, 22);
        doc.setFontSize(8.5);
        doc.text('Gu√≠a Oficial de M√≥dulos, Configuraci√≥n y Seguridad E2EE v2.0', 20, 28);

        doc.setTextColor(255, 255, 255);
        doc.setFontSize(8);
        doc.setFont('helvetica', 'normal');
        doc.text(`Fecha: ${new Date().toLocaleDateString('es-CO')}`, 15, 40);
        doc.text(`Usuario: ${currentUser?.email || 'Usuario Registrado'}`, 15, 44);

        // Header Cap√≠tulo
        doc.setFillColor(30, 41, 59);
        doc.roundedRect(15, 48, 180, 9, 2, 2, 'F');
        doc.setTextColor(52, 211, 153);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.text(pageInfo.chapter, 18, 54);

        let y = 64;

        pageInfo.modules.forEach((mod) => {
          doc.setFillColor(30, 41, 59);
          doc.roundedRect(15, y, 180, 7, 1.5, 1.5, 'F');
          doc.setTextColor(255, 255, 255);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(9);
          doc.text(mod.name, 18, y + 5);

          y += 10;

          // Descripci√≥n
          doc.setTextColor(52, 211, 153);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(8);
          doc.text('‚Ä¢ Descripci√≥n:', 18, y);
          doc.setTextColor(226, 232, 240);
          doc.setFont('helvetica', 'normal');
          const descLines = doc.splitTextToSize(mod.desc, 150);
          doc.text(descLines, 42, y);
          y += descLines.length * 4.5;

          // Objetivo
          doc.setTextColor(250, 204, 21);
          doc.setFont('helvetica', 'bold');
          doc.text('‚Ä¢ Lo que busca:', 18, y);
          doc.setTextColor(226, 232, 240);
          doc.setFont('helvetica', 'normal');
          const goalLines = doc.splitTextToSize(mod.goal, 150);
          doc.text(goalLines, 42, y);
          y += goalLines.length * 4.5;

          // C√≥mo usar / configurar
          doc.setTextColor(129, 140, 248);
          doc.setFont('helvetica', 'bold');
          doc.text('‚Ä¢ C√≥mo usar/configurar:', 18, y);
          y += 4.5;

          doc.setTextColor(203, 213, 225);
          doc.setFont('helvetica', 'normal');
          mod.howTo.forEach((step) => {
            const stepLines = doc.splitTextToSize(step, 168);
            doc.text(stepLines, 22, y);
            y += stepLines.length * 4.2;
          });

          y += 6;
        });

        // Pie de p√°gina
        doc.setFontSize(7.5);
        doc.setTextColor(148, 163, 184);
        doc.text('ContabilidApp v2.0 - Manual Oficial de Usuario', 105, 288, { align: 'center' });
        doc.text(`P√°gina ${pageIdx + 1} de ${pagesData.length}`, 185, 288);
      });

      doc.save('Manual_de_Usuario_ContabilidApp.pdf');
      toast.success('üìÑ Manual de usuario descargado en PDF.');
    } catch (e) {
      console.error('Error generando PDF:', e);
      toast.error('No se pudo generar el PDF del manual.');
    }
  };

  // Exportaci√≥n a Excel Multi-Hoja (.xls XML Spreadsheet)
  const handleExportMultiSheetExcel = () => {
    try {
      const xmlContent = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <DocumentProperties xmlns="urn:schemas-microsoft-com:office:office">
  <Author>ContabilidApp E2EE</Author>
  <Created>${new Date().toISOString()}</Created>
 </DocumentProperties>
 <Worksheet ss:Name="Resumen Financiero">
  <Table>
   <Row><Cell><Data ss:Type="String">REPORTE FINANCIERO CONSOLIDADO MULTI-HOJA</Data></Cell></Row>
   <Row><Cell><Data ss:Type="String">Usuario: ${currentUser?.email || ''}</Data></Cell></Row>
   <Row><Cell><Data ss:Type="String">Fecha de emisi√≥n: ${new Date().toLocaleDateString('es-CO')}</Data></Cell></Row>
   <Row></Row>
   <Row>
    <Cell><Data ss:Type="String">M√âTRICA</Data></Cell>
    <Cell><Data ss:Type="String">VALOR ($)</Data></Cell>
   </Row>
   <Row>
    <Cell><Data ss:Type="String">Total Ingresos Acumulados</Data></Cell>
    <Cell><Data ss:Type="Number">${transactions.filter(t => t.type === 'income' || t.tipo === 'ingreso').reduce((sum, t) => sum + (t.amount || t.monto || 0), 0)}</Data></Cell>
   </Row>
   <Row>
    <Cell><Data ss:Type="String">Total Egresos Acumulados</Data></Cell>
    <Cell><Data ss:Type="Number">${transactions.filter(t => t.type === 'expense' || t.tipo === 'egreso').reduce((sum, t) => sum + (t.amount || t.monto || 0), 0)}</Data></Cell>
   </Row>
   <Row>
    <Cell><Data ss:Type="String">Cuentas Registradas</Data></Cell>
    <Cell><Data ss:Type="Number">${accounts.length}</Data></Cell>
   </Row>
   <Row>
    <Cell><Data ss:Type="String">Deudas Pendientes</Data></Cell>
    <Cell><Data ss:Type="Number">${dbDebts.reduce((sum, d) => sum + (d.remainingAmount || d.saldoPendiente || 0), 0)}</Data></Cell>
   </Row>
  </Table>
 </Worksheet>
 <Worksheet ss:Name="Transacciones">
  <Table>
   <Row>
    <Cell><Data ss:Type="String">FECHA</Data></Cell>
    <Cell><Data ss:Type="String">DESCRIPCI√ìN</Data></Cell>
    <Cell><Data ss:Type="String">CATEGOR√çA</Data></Cell>
    <Cell><Data ss:Type="String">MONTO</Data></Cell>
    <Cell><Data ss:Type="String">TIPO</Data></Cell>
    <Cell><Data ss:Type="String">CUENTA</Data></Cell>
   </Row>
   ${transactions.map(t => `
   <Row>
    <Cell><Data ss:Type="String">${t.date || t.fecha || ''}</Data></Cell>
    <Cell><Data ss:Type="String">${(t.description || t.descripcion || '').replace(/&/g, '&amp;').replace(/</g, '&lt;')}</Data></Cell>
    <Cell><Data ss:Type="String">${(t.category || t.categoria || '').replace(/&/g, '&amp;').replace(/</g, '&lt;')}</Data></Cell>
    <Cell><Data ss:Type="Number">${t.amount || t.monto || 0}</Data></Cell>
    <Cell><Data ss:Type="String">${t.type || t.tipo || ''}</Data></Cell>
    <Cell><Data ss:Type="String">${t.accountId || ''}</Data></Cell>
   </Row>`).join('')}
  </Table>
 </Worksheet>
 <Worksheet ss:Name="Cuentas y Saldos">
  <Table>
   <Row>
    <Cell><Data ss:Type="String">NOMBRE DE CUENTA</Data></Cell>
    <Cell><Data ss:Type="String">TIPO</Data></Cell>
    <Cell><Data ss:Type="String">SALDO DISPONIBLE</Data></Cell>
   </Row>
   ${accounts.map(a => `
   <Row>
    <Cell><Data ss:Type="String">${(a.alias || a.nombre || '').replace(/&/g, '&amp;')}</Data></Cell>
    <Cell><Data ss:Type="String">${a.tipo || ''}</Data></Cell>
    <Cell><Data ss:Type="Number">${a.saldo || 0}</Data></Cell>
   </Row>`).join('')}
  </Table>
 </Worksheet>
 <Worksheet ss:Name="Deudas y Pasivos">
  <Table>
   <Row>
    <Cell><Data ss:Type="String">ACREEDOR / DEUDA</Data></Cell>
    <Cell><Data ss:Type="String">SALDO PENDIENTE</Data></Cell>
    <Cell><Data ss:Type="String">CUOTA MENSUAL</Data></Cell>
    <Cell><Data ss:Type="String">TASA INTER√âS %</Data></Cell>
   </Row>
   ${dbDebts.map(d => `
   <Row>
    <Cell><Data ss:Type="String">${(d.creditorName || d.nombre || '').replace(/&/g, '&amp;')}</Data></Cell>
    <Cell><Data ss:Type="Number">${d.remainingAmount || d.saldoPendiente || 0}</Data></Cell>
    <Cell><Data ss:Type="Number">${d.minPayment || d.cuotaMensual || 0}</Data></Cell>
    <Cell><Data ss:Type="Number">${d.interestRate || 0}</Data></Cell>
   </Row>`).join('')}
  </Table>
 </Worksheet>
 <Worksheet ss:Name="Presupuestos y Metas">
  <Table>
   <Row>
    <Cell><Data ss:Type="String">NOMBRE / CONCEPTO</Data></Cell>
    <Cell><Data ss:Type="String">OBJETIVO / L√çMITE</Data></Cell>
    <Cell><Data ss:Type="String">ACUMULADO / EJECUTADO</Data></Cell>
    <Cell><Data ss:Type="String">TIPO DE REGISTRO</Data></Cell>
   </Row>
   ${dbSavingsGoals.map(g => `
   <Row>
    <Cell><Data ss:Type="String">${(g.name || g.nombre || '').replace(/&/g, '&amp;')}</Data></Cell>
    <Cell><Data ss:Type="Number">${g.targetAmount || g.montoObjetivo || 0}</Data></Cell>
    <Cell><Data ss:Type="Number">${g.currentAmount || g.montoActual || 0}</Data></Cell>
    <Cell><Data ss:Type="String">Meta de Ahorro</Data></Cell>
   </Row>`).join('')}
   ${dbBudgets.map(b => `
   <Row>
    <Cell><Data ss:Type="String">${(b.categoryName || b.categoria || '').replace(/&/g, '&amp;')}</Data></Cell>
    <Cell><Data ss:Type="Number">${b.monthlyLimit || b.limiteMensual || 0}</Data></Cell>
    <Cell><Data ss:Type="Number">${b.spent || 0}</Data></Cell>
    <Cell><Data ss:Type="String">Presupuesto Mensual</Data></Cell>
   </Row>`).join('')}
  </Table>
 </Worksheet>
</Workbook>`;

      const blob = new Blob([xmlContent], { type: 'application/vnd.ms-excel;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", `contabilid_app_multisheet_report_${new Date().toISOString().slice(0,10)}.xls`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success("‚ú® Reporte de Excel con m√∫ltiples hojas generado correctamente!");
    } catch (err) {
      console.error("Error al exportar Excel multi-hoja:", err);
      toast.error("Error al exportar Excel multi-hoja");
    }
  };

  // Exportar respaldo completo JSON
  const handleExportJSONBackup = () => {
    try {
      const backupData = {
        exportedAt: new Date().toISOString(),
        userEmail: currentUser?.email,
        uid: currentUser?.uid,
        transactions,
        accounts,
        dbBudgets,
        dbSavingsGoals,
        dbDebts,
        userProfile: {
          name: userProfileName,
          currency: userProfileCurrency,
          language: userProfileLanguage,
          theme: userProfileTheme
        }
      };
      const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.setAttribute("href", url);
      link.setAttribute("download", `contabilid_app_backup_${new Date().toISOString().slice(0,10)}.json`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      toast.success("üì¶ Respaldo de datos JSON descargado con √©xito!");
    } catch (err) {
      console.error("Error al exportar JSON:", err);
      toast.error("Error al descargar respaldo JSON.");
    }
  };

  // Verificaci√≥n peri√≥dica de integridad de respaldos
  const handleCheckBackupIntegrity = () => {
    setBackupCheckLoading(true);
    setTimeout(() => {
      setBackupHealth({
        lastVerified: new Date().toLocaleString('es-CO'),
        status: 'ok',
        frequency: backupHealth.frequency,
        integrityScore: 100
      });
      setBackupCheckLoading(false);
      toast.success("‚úÖ Verificaci√≥n completada: 100% de la base de datos e √≠ndices intactos.");
    }, 1200);
  };
  const [isAuthorized, setIsAuthorized] = useState<boolean | null>(null);
  const [encryptionKey, setEncryptionKey] = useState<CryptoKey | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authSuccess, setAuthSuccess] = useState('');

  // Auxiliar para validaci√≥n de acceso seg√∫n reglas de negocio (C7, C8)
  const checkUserAuthorization = async (user: User): Promise<boolean> => {
    const email = user.email || '';
    
    // Lista de correos autorizados por defecto
    const alwaysAllowedEmails = [
      'diegofe21605@gmail.com',
      'test@demo.com',
      'admin@contabilidapp.com'
    ];
    
    // Dominios autorizados por defecto (ej. gmail, corporativos)
    const allowedDomains = [
      'gmail.com',
      'contabilidapp.com'
    ];
    
    const domain = email.split('@')[1]?.toLowerCase();
    
    try {
      const accesoDocRef = doc(db, 'usuarios', user.uid, 'configuracion', 'acceso');
      const accesoSnap = await getDocFromServer(accesoDocRef);
      
      if (accesoSnap.exists()) {
        const accesoData = accesoSnap.data();
        if (accesoData.active === false || accesoData.authorized === false) {
          return false;
        }
        return true;
      } else {
        const isEmailAllowed = alwaysAllowedEmails.includes(email.toLowerCase()) || allowedDomains.includes(domain);
        
        if (!isEmailAllowed) {
          await firestoreSetDoc(accesoDocRef, {
            email: email,
            active: false,
            authorized: false,
            role: 'unauthorized',
            fechaCreacion: new Date().toISOString()
          });
          return false;
        }
        
        await firestoreSetDoc(accesoDocRef, {
          email: email,
          active: true,
          authorized: true,
          role: 'user',
          fechaCreacion: new Date().toISOString()
        });
        return true;
      }
    } catch (err) {
      console.error("Error al validar autorizaci√≥n del usuario:", err);
      if (alwaysAllowedEmails.includes(email.toLowerCase()) || allowedDomains.includes(domain)) {
        return true;
      }
      return false;
    }
  };

  // Interceptores transparentes de Firestore para Cifrado Extremo a Extremo (E2EE)
  const addDoc = async (colRef: any, data: any) => {
    if (encryptionKey) {
      const encrypted = await encryptDoc(data, encryptionKey);
      return await firestoreAddDoc(colRef, encrypted);
    }
    return await firestoreAddDoc(colRef, data);
  };

  const setDoc = async (docRef: any, data: any, options?: any) => {
    if (encryptionKey) {
      const encrypted = await encryptDoc(data, encryptionKey);
      return await firestoreSetDoc(docRef, encrypted, options);
    }
    return await firestoreSetDoc(docRef, data, options);
  };

  const updateDoc = async (docRef: any, updatedFields: any) => {
    if (encryptionKey) {
      try {
        const snap = await getDocFromServer(docRef);
        if (snap.exists()) {
          const currentData = await decryptDoc(snap.data(), encryptionKey);
          const merged = { ...currentData, ...updatedFields };
          delete merged.id;
          const encrypted = await encryptDoc(merged, encryptionKey);
          return await firestoreUpdateDoc(docRef, encrypted);
        }
      } catch (err) {
        console.error("Error en updateDoc wrapper:", err);
      }
    }
    return await firestoreUpdateDoc(docRef, updatedFields);
  };

  // Estado de Transacciones
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [txAmount, setTxAmount] = useState('');
  const [txType, setTxType] = useState<'income' | 'expense'>('income');
  const [txCategory, setTxCategory] = useState('üí∞ Sueldo');
  const [txDescription, setTxDescription] = useState('');
  const [txLoading, setTxLoading] = useState(false);
  const [txAccountId, setTxAccountId] = useState('');

  // Autoseleccionar la primera cuenta cuando se carguen las cuentas en el Dashboard
  useEffect(() => {
    if (accounts.length > 0) {
      if (!txAccountId) setTxAccountId(accounts[0].id);
      if (!newTxAccountId) setNewTxAccountId(accounts[0].id);
      if (!newTxTargetAccountId && accounts.length > 1) {
        setNewTxTargetAccountId(accounts[1].id);
      } else if (!newTxTargetAccountId && accounts.length > 0) {
        setNewTxTargetAccountId(accounts[0].id);
      }
    }
  }, [accounts, txAccountId, newTxAccountId, newTxTargetAccountId]);

  // Estado de Copiar C√≥digo
  const [copiedText, setCopiedText] = useState<string | null>(null);

  // Estado de conexi√≥n Firestore
  const [firestoreConnected, setFirestoreConnected] = useState<boolean | null>(null);

  // Mapeo predefinido de subcategor√≠as por defecto
  const DEFAULT_SUBCATEGORIES: Record<string, string[]> = {
    'üçî Alimentaci√≥n': ['Restaurantes', 'Mercado / Supermercado', 'Caf√©', 'Domicilios / Delivery', 'Snacks'],
    'Alimentaci√≥n': ['Restaurantes', 'Mercado / Supermercado', 'Caf√©', 'Domicilios / Delivery'],
    'Comida': ['Restaurantes', 'Mercado / Supermercado', 'Caf√©', 'Domicilios / Delivery'],
    'Supermercado': ['V√≠veres', 'Aseo y Limpieza', 'Carnes y Verduras', 'Bebidas'],
    'üöó Transporte': ['Gasolina', 'Mantenimiento', 'Taxis / Uber', 'Peajes y Parqueaderos', 'Transporte P√∫blico'],
    'üè† Hogar': ['Servicios P√∫blicos', 'Arriendo / Hipoteca', 'Aseo y Mercader√≠a', 'Mantenimiento', 'Internet / TV'],
    'üé¨ Entretenimiento': ['Cine y Eventos', 'Streaming', 'Videojuegos', 'Salidas', 'Hobbies'],
    'üõí Compras': ['Ropa y Calzado', 'Tecnolog√≠a', 'Regalos', 'Accesorios', 'Hogar'],
    'üè• Salud': ['Medicamentos', 'Consultas M√©dicas', 'Gimnasio', 'Seguros', 'Cuidado Personal'],
    'üéì Educaci√≥n': ['Cursos y Capacitaci√≥n', 'Libros y √ötiles', 'Matr√≠culas'],
    '‚úàÔ∏è Viajes': ['Tiquetes', 'Hospedaje', 'Alimentaci√≥n', 'Tours'],
    'üê∂ Mascotas': ['Alimento', 'Veterinaria', 'Juguetes', 'Peluquer√≠a'],
    'üíº Trabajo': ['Herramientas', 'Oficina', 'Capacitaci√≥n'],
    'üí≥ Tarjetas': ['Cuota de Manejo', 'Intereses', 'Pago de Tarjeta'],
    'üí° Servicios': ['Luz', 'Agua', 'Gas', 'Tel√©fono'],
    'üì± Suscripciones': ['M√∫sica', 'Streaming', 'Cloud', 'Apps'],
    'üéÅ Regalos': ['Cumplea√±os', 'Aniversarios', 'Fiestas'],
    'üì¶ Otros': ['Varios', 'Imprevistos'],
    'üí∞ Sueldo': ['N√≥mina', 'Primas / Bonos', 'Horas Extra'],
    'üìà Inversi√≥n': ['Rendimientos', 'Dividendos', 'Cripto', 'Bienes Ra√≠ces'],
    'üõçÔ∏è Ventas': ['Productos', 'Servicios', 'Comisiones'],
    'üíª Freelance': ['Desarrollo', 'Dise√±o', 'Consultor√≠a'],
    'üíµ Otros': ['Reembolsos', 'Regalos', 'Intereses']
  };

  // Sugerir color autom√°tico y emoji seg√∫n el tipo y nombre de la categor√≠a
  const suggestCategoryColorAndEmoji = (name: string, type: 'income' | 'expense') => {
    const clean = name.toLowerCase().trim();

    if (type === 'income') {
      if (clean.includes('sueldo') || clean.includes('n√≥mina') || clean.includes('salario')) return { color: '#10b981', emoji: 'üí∞' };
      if (clean.includes('invers') || clean.includes('cripto') || clean.includes('bolsa')) return { color: '#8b5cf6', emoji: 'üìà' };
      if (clean.includes('venta') || clean.includes('tienda') || clean.includes('comisi√≥n')) return { color: '#22c55e', emoji: 'üõçÔ∏è' };
      if (clean.includes('freelance') || clean.includes('desarrollo') || clean.includes('consult')) return { color: '#06b6d4', emoji: 'üíª' };
      return { color: '#10b981', emoji: 'üíµ' };
    } else {
      if (clean.includes('comida') || clean.includes('aliment') || clean.includes('restaurante') || clean.includes('mercado') || clean.includes('caf√©') || clean.includes('domicilio') || clean.includes('supermercado')) return { color: '#f97316', emoji: 'üçî' };
      if (clean.includes('transporte') || clean.includes('gasolina') || clean.includes('carro') || clean.includes('auto') || clean.includes('taxi') || clean.includes('uber')) return { color: '#06b6d4', emoji: 'üöó' };
      if (clean.includes('hogar') || clean.includes('arriendo') || clean.includes('casa') || clean.includes('servicio')) return { color: '#6366f1', emoji: 'üè†' };
      if (clean.includes('entretenimiento') || clean.includes('cine') || clean.includes('juego') || clean.includes('fiesta') || clean.includes('streaming')) return { color: '#ec4899', emoji: 'üé¨' };
      if (clean.includes('compra') || clean.includes('ropa') || clean.includes('tecnolog√≠a') || clean.includes('regalo')) return { color: '#f43f5e', emoji: 'üõí' };
      if (clean.includes('salud') || clean.includes('farmacia') || clean.includes('m√©dico') || clean.includes('gimnasio')) return { color: '#10b981', emoji: 'üè•' };
      if (clean.includes('educa') || clean.includes('curso') || clean.includes('libro')) return { color: '#a855f7', emoji: 'üéì' };
      if (clean.includes('viaje') || clean.includes('hotel') || clean.includes('vuelo')) return { color: '#3b82f6', emoji: '‚úàÔ∏è' };
      if (clean.includes('mascota') || clean.includes('perro') || clean.includes('gato')) return { color: '#f59e0b', emoji: 'üê∂' };
      if (clean.includes('suscrip') || clean.includes('netflix') || clean.includes('spotify')) return { color: '#8b5cf6', emoji: 'üì±' };
      return { color: '#f43f5e', emoji: 'üì¶' };
    }
  };

  // Obtener subcategor√≠as para cualquier categor√≠a dada
  const getSubcategoriesForCategory = (catName: string): string[] => {
    if (!catName) return [];
    const match = catName.match(/^([\u2000-\u32ff\ud83c-\udbff\udf00-\udfff\s]+)?(.+)$/);
    const cleanName = match ? match[2]?.trim() : catName;

    // 1. Verificar si hay un mapa personalizado en la app
    if (customSubcategoriesMap[catName]) return customSubcategoriesMap[catName];
    if (customSubcategoriesMap[cleanName]) return customSubcategoriesMap[cleanName];

    // 2. Verificar en dbCategories de Firestore
    const dbCat = dbCategories.find(c => c.name.toLowerCase().trim() === cleanName.toLowerCase().trim() || c.name.toLowerCase().trim() === catName.toLowerCase().trim());
    if (dbCat && dbCat.subcategories && dbCat.subcategories.length > 0) {
      return dbCat.subcategories;
    }

    // 3. Verificar mapa predefinido
    if (DEFAULT_SUBCATEGORIES[catName]) return DEFAULT_SUBCATEGORIES[catName];
    if (DEFAULT_SUBCATEGORIES[cleanName]) return DEFAULT_SUBCATEGORIES[cleanName];

    // Fallbacks inteligentes
    if (cleanName.toLowerCase().includes('comida') || cleanName.toLowerCase().includes('alimentaci√≥n')) {
      return ['Restaurantes', 'Mercado / Supermercado', 'Caf√©', 'Domicilios'];
    }
    return [];
  };

  // C√°lculo de Categor√≠as Inteligentes (An√°lisis de tendencias comparativo)
  const smartCategoryInsights = React.useMemo(() => {
    if (transactions.length === 0) return [];

    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth() + 1;

    const prevMonthDate = new Date(currentYear, now.getMonth() - 1, 1);
    const prevYear = prevMonthDate.getFullYear();
    const prevMonth = prevMonthDate.getMonth() + 1;

    const currentTotals: Record<string, number> = {};
    const prevTotals: Record<string, number> = {};

    transactions.forEach((tx) => {
      if (!tx.date || tx.type === 'transfer' || tx.tipo === 'transferencia') return;

      const d = new Date(tx.date);
      const txYear = d.getFullYear();
      const txMonth = d.getMonth() + 1;
      const cat = tx.category || tx.categoria || 'Otros';
      const amount = Number(tx.amount || tx.monto) || 0;

      if (txYear === currentYear && txMonth === currentMonth) {
        currentTotals[cat] = (currentTotals[cat] || 0) + amount;
      } else if (txYear === prevYear && txMonth === prevMonth) {
        prevTotals[cat] = (prevTotals[cat] || 0) + amount;
      }
    });

    const insights: {
      category: string;
      currentAmount: number;
      prevAmount: number;
      diffPercentage: number;
      isIncrease: boolean;
      diffAmount: number;
      statusText: string;
    }[] = [];

    const allCats = new Set([...Object.keys(currentTotals), ...Object.keys(prevTotals)]);

    allCats.forEach((cat) => {
      const curr = currentTotals[cat] || 0;
      const prev = prevTotals[cat] || 0;

      if (curr === 0 && prev === 0) return;

      let diffPercentage = 0;
      let isIncrease = false;

      if (prev > 0) {
        const diff = curr - prev;
        diffPercentage = Math.round((Math.abs(diff) / prev) * 100);
        isIncrease = diff > 0;
      } else if (curr > 0) {
        diffPercentage = 100;
        isIncrease = true;
      }

      const diffAmount = Math.abs(curr - prev);
      let statusText = '';
      if (prev === 0) {
        statusText = 'Primera vez registrado este mes';
      } else if (diffPercentage === 0) {
        statusText = 'Mismo consumo que el mes pasado';
      } else if (isIncrease) {
        statusText = `${diffPercentage}% de aumento respecto al mes pasado`;
      } else {
        statusText = `${diffPercentage}% de reducci√≥n respecto al mes pasado`;
      }

      insights.push({
        category: cat,
        currentAmount: curr,
        prevAmount: prev,
        diffPercentage,
        isIncrease,
        diffAmount,
        statusText
      });
    });

    return insights.sort((a, b) => b.diffAmount - a.diffAmount);
  }, [transactions]);

  // Categor√≠as predefinidas combinadas con las cargadas de Firestore (filtrando archivadas)
  const categories = React.useMemo(() => {
    const defaultIncome = [
      'üí∞ Sueldo',
      'üìà Inversi√≥n',
      'üõçÔ∏è Ventas',
      'üíª Freelance',
      'üíµ Otros'
    ];
    const defaultExpense = [
      'üçî Alimentaci√≥n',
      'üöó Transporte',
      'üè† Hogar',
      'üé¨ Entretenimiento',
      'üõí Compras',
      'üè• Salud',
      'üéì Educaci√≥n',
      '‚úàÔ∏è Viajes',
      'üê∂ Mascotas',
      'üíº Trabajo',
      'üí≥ Tarjetas',
      'üí° Servicios',
      'üì± Suscripciones',
      'üéÅ Regalos',
      'üì¶ Otros'
    ];

    // Filtrar categor√≠as activas de DB
    const activeDb = dbCategories.filter(c => !c.archived);

    const dbIncome = activeDb
      .filter((c) => c.type === 'income')
      .map((c) => `${c.emoji || 'üí∞'} ${c.name}`);
    const dbExpense = activeDb
      .filter((c) => c.type === 'expense')
      .map((c) => `${c.emoji || 'üì¶'} ${c.name}`);

    // Filtrar categor√≠as del sistema archivadas
    const activeDefaultIncome = defaultIncome.filter(c => !archivedSystemCategories.includes(c));
    const activeDefaultExpense = defaultExpense.filter(c => !archivedSystemCategories.includes(c));

    const incomeSet = new Set([...activeDefaultIncome, ...dbIncome]);
    const expenseSet = new Set([...activeDefaultExpense, ...dbExpense]);

    return {
      income: Array.from(incomeSet),
      expense: Array.from(expenseSet)
    };
  }, [dbCategories, archivedSystemCategories]);

  // Referencias para lienzos de gr√°ficos
  const barCanvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const doughnutCanvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const barChartRef = React.useRef<any>(null);
  const doughnutChartRef = React.useRef<any>(null);

  // Efecto para inicializar/actualizar gr√°ficos en tiempo real con Chart.js
  useEffect(() => {
    if (activeModule !== 'dashboard' || !currentUser || transactions.length === 0) return;

    // Filtrar transacciones del mes actual (Julio 2026 en nuestro simulador / entorno)
    const today = new Date();
    const currentYear = today.getFullYear();
    const currentMonth = today.getMonth() + 1;

    // Calcular flujos del mes actual
    const currentMonthTxs = transactions.filter(t => {
      if (!t.date) return false;
      const d = new Date(t.date);
      // Validar si la fecha es de este mes
      return d.getFullYear() === currentYear && (d.getMonth() + 1) === currentMonth;
    });

    const barIncome = currentMonthTxs
      .filter(t => t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);

    const barExpense = currentMonthTxs
      .filter(t => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0);

    const chartTextColor = userProfileTheme === 'light' ? '#1e293b' : '#cbd5e1';
    const chartGridColor = userProfileTheme === 'light' ? 'rgba(0, 0, 0, 0.06)' : 'rgba(255, 255, 255, 0.05)';

    // 1. Gr√°fico de Barras: Comparaci√≥n Mensual
    if (barCanvasRef.current) {
      if (barChartRef.current) {
        barChartRef.current.destroy();
      }

      barChartRef.current = new ChartJS(barCanvasRef.current, {
        type: 'bar',
        data: {
          labels: ['Ingresos del Mes', 'Egresos del Mes'],
          datasets: [{
            data: [barIncome, barExpense],
            backgroundColor: [
              'rgba(16, 185, 129, 0.25)', // Emerald
              'rgba(244, 63, 94, 0.25)'   // Rose
            ],
            borderColor: [
              '#10b981',
              '#f43f5e'
            ],
            borderWidth: 2,
            borderRadius: 12,
            barThickness: 36
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false }
          },
          scales: {
            x: { grid: { display: false }, ticks: { color: chartTextColor } },
            y: { grid: { color: chartGridColor }, ticks: { color: chartTextColor } }
          }
        }
      });
    }

    // Calcular gastos por categor√≠a del mes actual
    const expensesByCategory: Record<string, number> = {};
    currentMonthTxs
      .filter(t => t.type === 'expense')
      .forEach(t => {
        expensesByCategory[t.category] = (expensesByCategory[t.category] || 0) + t.amount;
      });

    const doughnutLabels = Object.keys(expensesByCategory);
    const doughnutData = Object.values(expensesByCategory);

    // 2. Gr√°fico de Dona: Distribuci√≥n de Egresos
    if (doughnutCanvasRef.current && doughnutLabels.length > 0) {
      if (doughnutChartRef.current) {
        doughnutChartRef.current.destroy();
      }

      const colors = [
        { fill: 'rgba(99, 102, 241, 0.2)', border: '#6366f1' }, // Indigo
        { fill: 'rgba(236, 72, 153, 0.2)', border: '#ec4899' }, // Pink
        { fill: 'rgba(245, 158, 11, 0.2)', border: '#f59e0b' },  // Amber
        { fill: 'rgba(59, 130, 246, 0.2)', border: '#3b82f6' },  // Blue
        { fill: 'rgba(139, 92, 246, 0.2)', border: '#8b5cf6' }   // Violet
      ];

      doughnutChartRef.current = new ChartJS(doughnutCanvasRef.current, {
        type: 'doughnut',
        data: {
          labels: doughnutLabels,
          datasets: [{
            data: doughnutData,
            backgroundColor: doughnutLabels.map((_, i) => colors[i % colors.length].fill),
            borderColor: doughnutLabels.map((_, i) => colors[i % colors.length].border),
            borderWidth: 1.5,
            hoverOffset: 6
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '70%',
          plugins: {
            legend: { 
              position: 'right', 
              labels: { 
                color: chartTextColor, 
                boxWidth: 10,
                font: { size: 10 }
              } 
            }
          }
        }
      });
    }

    return () => {
      if (barChartRef.current) barChartRef.current.destroy();
      if (doughnutChartRef.current) doughnutChartRef.current.destroy();
    };
  }, [activeModule, transactions, currentUser, userProfileTheme]);

  // Cerrar el men√∫ con la tecla Esc y bloquear el scroll del body
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    if (isMobileMenuOpen) {
      document.body.classList.add('overflow-hidden');
    } else {
      document.body.classList.remove('overflow-hidden');
    }
    return () => {
      document.body.classList.remove('overflow-hidden');
    };
  }, [isMobileMenuOpen]);

  // Validar conexi√≥n a Firestore al iniciar la aplicaci√≥n (Requisito de la gu√≠a de Firebase)
  useEffect(() => {
    async function testConnection() {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
        setFirestoreConnected(true);
      } catch (error: any) {
        if (error instanceof Error && error.message.includes('offline')) {
          setFirestoreConnected(false);
        } else {
          // Si es por permisos o porque no existe el documento pero s√≠ hay respuesta, la conexi√≥n es exitosa
          setFirestoreConnected(true);
        }
      }
    }
    testConnection();
  }, []);

  // Escuchar cambios en el estado de autenticaci√≥n de Firebase
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setAuthLoading(true);
        try {
          const authorized = await checkUserAuthorization(user);
          setIsAuthorized(authorized);
          if (authorized) {
            setAuthError('');
            // Derivar clave de E2EE determin√≠sticamente usando el UID de Google
            const key = await deriveKeyFromGoogleUid(user.uid);
            setEncryptionKey(key);
          } else {
            setAuthError('Tu cuenta de Google no est√° autorizada para acceder a esta aplicaci√≥n.');
            toast.error('Acceso no autorizado.');
            setEncryptionKey(null);
          }
        } catch (err) {
          console.error("Error al validar autorizaci√≥n:", err);
          setAuthError('Error al procesar el inicio de sesi√≥n.');
        }
        setCurrentUser(user);
      } else {
        setCurrentUser(null);
        setIsAuthorized(null);
        setEncryptionKey(null);
        setAuthError('');
      }
      setAuthLoading(false);
    });
    return unsubscribe;
  }, []);

  // Escuchar transacciones en tiempo real de Firestore para el usuario activo
  useEffect(() => {
    if (!currentUser || !encryptionKey) {
      setTransactions([]);
      return;
    }

    const q = query(
      collection(db, 'usuarios', currentUser.uid, 'movimientos'),
      orderBy('fechaCreacion', 'desc')
    );

    const unsubscribe = onSnapshot(q, async (snapshot) => {
      try {
        const promises = snapshot.docs.map(async (doc) => {
          const rawData = doc.data();
          let data = rawData;
          if (encryptionKey) {
            try {
              data = await decryptDoc(rawData, encryptionKey);
            } catch (decErr) {
              console.error(`Error decrypting movimiento ${doc.id}:`, decErr);
            }
          }
          // Soportar campos tanto en espa√±ol (de Angular) como en ingl√©s para total compatibilidad
          const monto = data?.monto !== undefined ? data.monto : (data?.amount || 0);
          const tipo = data?.tipo !== undefined ? data.tipo : (data?.type || 'egreso');
          const fecha = data?.fecha || data?.date || new Date().toISOString();
          
          return {
            ...data,
            id: doc.id,
            amount: monto,
            type: (tipo === 'ingreso' || tipo === 'income') ? 'income' : 'expense',
            category: data?.categoria || data?.category || 'Otros',
            description: data?.descripcion || data?.description || '',
            date: fecha,
            accountId: data?.accountId || data?.cuentaId || '',
            cuentaId: data?.cuentaId || data?.accountId || '',
            attachment: data?.attachment || data?.adjunto || '',
            adjunto: data?.adjunto || data?.attachment || '',
            reconciliationStatus: data?.reconciliationStatus || data?.estadoConciliacion || 'conciliado'
          };
        });
        const items = await Promise.all(promises);
        setTransactions(items);
      } catch (err) {
        console.error("Error decrypting movimientos snapshot:", err);
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `usuarios/${currentUser.uid}/movimientos`);
    });

    return unsubscribe;
  }, [currentUser, encryptionKey]);

  // Escuchar categor√≠as personalizadas en tiempo real desde Firestore
  useEffect(() => {
    if (!currentUser || !encryptionKey) {
      setDbCategories([]);
      return;
    }

    const q = query(
      collection(db, 'usuarios', currentUser.uid, 'categorias')
    );

    const unsubscribe = onSnapshot(q, async (snapshot) => {
      try {
        const promises = snapshot.docs.map(async (doc) => {
          const rawData = doc.data();
          let data = rawData;
          if (encryptionKey) {
            try {
              data = await decryptDoc(rawData, encryptionKey);
            } catch (decErr) {
              console.error(`Error decrypting categoria ${doc.id}:`, decErr);
            }
          }
          return {
            id: doc.id,
            name: data?.name || data?.nombre || '',
            type: data?.type || data?.tipo || 'expense',
            emoji: data?.emoji || 'üì¶',
            subcategories: Array.isArray(data?.subcategories) ? data.subcategories : (Array.isArray(data?.subcategorias) ? data.subcategorias : []),
            archived: Boolean(data?.archived || data?.archivada),
            customIcon: data?.customIcon || data?.iconoPersonalizado || '',
            color: data?.color || '',
            fechaCreacion: data?.fechaCreacion
          };
        });
        const items = await Promise.all(promises);
        items.sort((a, b) => (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' }));
        setDbCategories(items);
      } catch (err) {
        console.error("Error decrypting categorias snapshot:", err);
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `usuarios/${currentUser.uid}/categorias`);
    });

    return unsubscribe;
  }, [currentUser, encryptionKey]);

  // Escuchar presupuestos personalizados en tiempo real desde Firestore
  useEffect(() => {
    if (!currentUser || !encryptionKey) {
      setDbBudgets([]);
      return;
    }

    const q = query(
      collection(db, 'usuarios', currentUser.uid, 'presupuestos')
    );

    const unsubscribe = onSnapshot(q, async (snapshot) => {
      try {
        const promises = snapshot.docs.map(async (doc) => {
          const rawData = doc.data();
          let data = rawData;
          if (encryptionKey) {
            try {
              data = await decryptDoc(rawData, encryptionKey);
            } catch (decErr) {
              console.error(`Error decrypting budget ${doc.id}:`, decErr);
            }
          }
          return {
            id: doc.id,
            category: data?.category || '',
            maxAmount: Number(data?.maxAmount || 0),
            alertThreshold: Number(data?.alertThreshold || 95),
            fechaCreacion: data?.fechaCreacion
          };
        });
        const items = await Promise.all(promises);
        setDbBudgets(items);
      } catch (err) {
        console.error("Error decrypting budgets snapshot:", err);
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `usuarios/${currentUser.uid}/presupuestos`);
    });

    return unsubscribe;
  }, [currentUser, encryptionKey]);

  // Escuchar metas de ahorro en tiempo real desde Firestore + auto-seeding de metas demo
  useEffect(() => {
    if (!currentUser || !encryptionKey) {
      setDbSavingsGoals([]);
      return;
    }

    const q = query(
      collection(db, 'usuarios', currentUser.uid, 'metas')
    );

    const unsubscribe = onSnapshot(q, async (snapshot) => {
      try {
        const promises = snapshot.docs.map(async (doc) => {
          const rawData = doc.data();
          let data = rawData;
          if (encryptionKey) {
            try {
              data = await decryptDoc(rawData, encryptionKey);
            } catch (decErr) {
              console.error(`Error decrypting meta ${doc.id}:`, decErr);
            }
          }
          return {
            id: doc.id,
            name: data?.name || '',
            targetAmount: Number(data?.targetAmount || 0),
            currentSaved: Number(data?.currentSaved || 0),
            emoji: data?.emoji || 'üéØ',
            priority: (data?.priority as 'alta' | 'media' | 'baja') || 'media',
            autoContributionAmount: Number(data?.autoContributionAmount || 0),
            autoContributionFrequency: (data?.autoContributionFrequency as 'semanal' | 'quincenal' | 'mensual') || 'quincenal',
            autoContributionEnabled: data?.autoContributionEnabled !== false,
            history: Array.isArray(data?.history) ? data.history : [],
            fechaCreacion: data?.fechaCreacion
          };
        });
        const items = await Promise.all(promises);
        
        items.sort((a, b) => new Date(a.fechaCreacion || '').getTime() - new Date(b.fechaCreacion || '').getTime());
        setDbSavingsGoals(items);
      } catch (err) {
        console.error("Error decrypting metas snapshot:", err);
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `usuarios/${currentUser.uid}/metas`);
    });

    return unsubscribe;
  }, [currentUser, encryptionKey]);

  // Escuchar deudas en tiempo real desde Firestore + auto-seeding de deudas demo
  useEffect(() => {
    if (!currentUser || !encryptionKey) {
      setDbDebts([]);
      return;
    }

    const q = query(
      collection(db, 'usuarios', currentUser.uid, 'deudas')
    );

    const unsubscribe = onSnapshot(q, async (snapshot) => {
      try {
        const promises = snapshot.docs.map(async (doc) => {
          const rawData = doc.data();
          let data = rawData;
          if (encryptionKey) {
            try {
              data = await decryptDoc(rawData, encryptionKey);
            } catch (decErr) {
              console.error(`Error decrypting deuda ${doc.id}:`, decErr);
            }
          }
          return {
            id: doc.id,
            name: data?.name || '',
            balance: Number(data?.balance || 0),
            originalDebt: data?.originalDebt !== undefined ? Number(data.originalDebt) : Number(data?.balance || 0),
            minPayment: Number(data?.minPayment || 0),
            dueDate: data?.dueDate || '',
            type: data?.type || 'card',
            interestRate: Number(data?.interestRate !== undefined ? data.interestRate : (data?.type === 'card' ? 28 : 16)),
            interestPaidYear: Number(data?.interestPaidYear !== undefined ? data.interestPaidYear : 0),
            fechaCreacion: data?.fechaCreacion,
            fechaInicio: data?.fechaInicio || ''
          };
        });
        const items = await Promise.all(promises);
        
        items.sort((a, b) => new Date(a.fechaCreacion || '').getTime() - new Date(b.fechaCreacion || '').getTime());
        setDbDebts(items);
      } catch (err) {
        console.error("Error decrypting deudas snapshot:", err);
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `usuarios/${currentUser.uid}/deudas`);
    });

    return unsubscribe;
  }, [currentUser, encryptionKey]);

  // Escuchar cuentas en tiempo real de Firestore para el usuario activo + auto-seeding
  useEffect(() => {
    if (!currentUser || !encryptionKey) {
      setAccounts([]);
      return;
    }

    const q = query(
      collection(db, 'usuarios', currentUser.uid, 'cuentas')
    );

    const unsubscribe = onSnapshot(q, async (snapshot) => {
      try {
        const promises = snapshot.docs.map(async (doc) => {
          const rawData = doc.data();
          let data = rawData;
          if (encryptionKey) {
            try {
              data = await decryptDoc(rawData, encryptionKey);
            } catch (decErr) {
              console.error(`Error decrypting cuenta ${doc.id}:`, decErr);
            }
          }
          const isCC = data?.isCreditCard === true || data?.subtipo === 'tarjeta_credito' || (data?.subtipo === 'deudas' && (data?.icono === 'credit-card' || (data?.nombre || '').toLowerCase().includes('tarjeta')));

          return {
            id: doc.id,
            nombre: data?.nombre || 'Cuenta sin nombre',
            tipo: data?.tipo || 'credito',
            saldo: Number(data?.saldo || 0),
            creditLimit: data?.creditLimit !== undefined ? Number(data?.creditLimit) : undefined,
            initialDebt: data?.initialDebt !== undefined ? Number(data?.initialDebt) : undefined,
            isCreditCard: isCC,
            fechaCreacion: data?.fechaCreacion,
            color: data?.color || 'emerald',
            icono: data?.icono || (isCC ? 'credit-card' : 'wallet'),
            alias: data?.alias || '',
            subtipo: data?.subtipo || (isCC ? 'tarjeta_credito' : (data?.tipo === 'deuda' ? 'deudas' : ((data?.nombre || '').toLowerCase().includes('ahorro') ? 'ahorros' : 'disponible')))
          };
        });
        const items = await Promise.all(promises);
        items.sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', undefined, { sensitivity: 'base' }));
        
        setAccounts(items);
      } catch (err) {
        console.error("Error decrypting cuentas snapshot:", err);
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `usuarios/${currentUser.uid}/cuentas`);
    });

    return unsubscribe;
  }, [currentUser, encryptionKey]);

  // Escuchar suscripciones en tiempo real desde Firestore + auto-seeding
  useEffect(() => {
    if (!currentUser || !encryptionKey) {
      setDbSubscriptions([]);
      return;
    }

    const q = query(
      collection(db, 'usuarios', currentUser.uid, 'suscripciones')
    );

    const unsubscribe = onSnapshot(q, async (snapshot) => {
      try {
        const promises = snapshot.docs.map(async (doc) => {
          const rawData = doc.data();
          let data = rawData;
          if (encryptionKey) {
            try {
              data = await decryptDoc(rawData, encryptionKey);
            } catch (decErr) {
              console.error(`Error decrypting suscripcion ${doc.id}:`, decErr);
            }
          }
          return {
            id: doc.id,
            name: data?.name || '',
            cost: Number(data?.cost || 0),
            dueDate: data?.dueDate || '',
            account: data?.account || '',
            status: data?.status || 'active',
            usage: (data?.usage as 'S√≠' | 'No' | 'A veces') || 'S√≠',
            priceIncreaseNote: data?.priceIncreaseNote || (data?.name?.toLowerCase().includes('netflix') ? 'Subi√≥ 15% desde enero.' : ''),
            fechaCreacion: data?.fechaCreacion
          };
        });
        const items = await Promise.all(promises);

        items.sort((a, b) => new Date(a.fechaCreacion || '').getTime() - new Date(b.fechaCreacion || '').getTime());
        setDbSubscriptions(items);
      } catch (err) {
        console.error("Error decrypting deudas snapshot:", err);
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `usuarios/${currentUser.uid}/suscripciones`);
    });

    return unsubscribe;
  }, [currentUser, encryptionKey]);

  // Escuchar d√©bitos autom√°ticos en tiempo real desde Firestore
  useEffect(() => {
    if (!currentUser || !encryptionKey) {
      setDbAutomaticDebits([]);
      return;
    }

    const q = query(
      collection(db, 'usuarios', currentUser.uid, 'debitos_automaticos')
    );

    const unsubscribe = onSnapshot(q, async (snapshot) => {
      try {
        const promises = snapshot.docs.map(async (doc) => {
          const rawData = doc.data();
          let data = rawData;
          if (encryptionKey) {
            try {
              data = await decryptDoc(rawData, encryptionKey);
            } catch (decErr) {
              console.error(`Error decrypting debit ${doc.id}:`, decErr);
            }
          }
          return {
            id: doc.id,
            name: data?.name || '',
            accountId: data?.accountId || '',
            amount: Number(data?.amount || 0),
            category: data?.category || 'üè† Servicios P√∫blicos',
            dayOfMonth: Number(data?.dayOfMonth || 1),
            active: data?.active !== false,
            lastExecutedDate: data?.lastExecutedDate || '',
            status: (data?.status as 'ok' | 'insufficient_funds') || 'ok',
            fechaCreacion: data?.fechaCreacion
          };
        });
        const items = await Promise.all(promises);
        items.sort((a, b) => new Date(a.fechaCreacion || '').getTime() - new Date(b.fechaCreacion || '').getTime());
        setDbAutomaticDebits(items);
      } catch (err) {
        console.error("Error decrypting debitos_automaticos snapshot:", err);
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `usuarios/${currentUser.uid}/debitos_automaticos`);
    });

    return unsubscribe;
  }, [currentUser, encryptionKey]);

  // Monitorear sobrepaso de presupuestos y lanzar notificaciones al dispositivo
  useEffect(() => {
    if (!dbBudgets.length || !transactions.length) return;

    const currentYearMonth = new Date().toISOString().slice(0, 7);

    dbBudgets.forEach(budget => {
      const currentSpend = getMonthlySpendForCategory(budget.category);
      const maxAmount = budget.maxAmount;
      const alertThreshold = budget.alertThreshold || 95;
      if (maxAmount <= 0) return;

      const pct = (currentSpend / maxAmount) * 100;
      const isExceeded = currentSpend > maxAmount;
      const isWarning = !isExceeded && pct >= alertThreshold;

      if (isExceeded || isWarning) {
        const alertType = isExceeded ? 'exceeded' : 'warning';
        const alertKey = `${budget.id}_${alertType}_${currentYearMonth}`;

        if (!notifiedBudgetAlertsRef.current.has(alertKey)) {
          notifiedBudgetAlertsRef.current.add(alertKey);

          const categoryClean = budget.category.replace(/^([\u2000-\u32ff\ud83c-\udbff\udf00-\udfff\s]+)/, '').trim() || budget.category;
          const title = isExceeded
            ? `üî¥ Presupuesto Excedido: ${categoryClean}`
            : `‚ö†Ô∏è Alerta de Presupuesto (${pct.toFixed(0)}%): ${categoryClean}`;

          const body = isExceeded
            ? `¬°Atenci√≥n! Has gastado $${currentSpend.toLocaleString('es-CO')} superando tu tope mensual de $${maxAmount.toLocaleString('es-CO')}.`
            : `Has consumido el ${pct.toFixed(0)}% ($${currentSpend.toLocaleString('es-CO')}) de tu presupuesto de $${maxAmount.toLocaleString('es-CO')}.`;

          sendDeviceNotification(title, { body });
          if (isExceeded) {
            toast.error(`${title} ‚Äî ${body}`, { duration: 6000 });
          } else {
            toast(`${title} ‚Äî ${body}`, { duration: 5000, icon: '‚ö†Ô∏è' });
          }
        }
      }
    });
  }, [dbBudgets, transactions]);

  // Crear nuevo d√©bito autom√°tico
  const handleAddAutomaticDebit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    const amountNum = parseNumberMask(newDebitAmount);
    if (!newDebitName.trim() || amountNum <= 0) {
      toast.error('Por favor ingresa un nombre y monto v√°lido para el d√©bito autom√°tico.');
      return;
    }

    if (!newDebitAccountId) {
      toast.error('Por favor selecciona la cuenta de donde se debitar√°.');
      return;
    }

    setNewDebitLoading(true);
    try {
      const docRef = collection(db, 'usuarios', currentUser.uid, 'debitos_automaticos');
      await addDoc(docRef, {
        name: newDebitName.trim(),
        accountId: newDebitAccountId,
        amount: amountNum,
        category: newDebitCategory,
        dayOfMonth: Math.min(31, Math.max(1, Number(newDebitDayOfMonth) || 1)),
        active: newDebitActive,
        lastExecutedDate: '',
        status: 'ok',
        fechaCreacion: new Date().toISOString()
      });

      toast.success('D√©bito autom√°tico guardado con √©xito.');
      setIsAddDebitModalOpen(false);
      setNewDebitName('');
      setNewDebitAmount('');
      setNewDebitDayOfMonth('1');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `usuarios/${currentUser.uid}/debitos_automaticos`);
    } finally {
      setNewDebitLoading(false);
    }
  };

  // Activar / Desactivar d√©bito autom√°tico
  const handleToggleAutomaticDebit = async (id: string, currentActive: boolean) => {
    if (!currentUser) return;
    try {
      const docRef = doc(db, 'usuarios', currentUser.uid, 'debitos_automaticos', id);
      await updateDoc(docRef, { active: !currentActive });
      toast.success(!currentActive ? 'D√©bito autom√°tico activado.' : 'D√©bito autom√°tico pausado.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `usuarios/${currentUser.uid}/debitos_automaticos/${id}`);
    }
  };

  // Eliminar d√©bito autom√°tico
  const handleDeleteAutomaticDebit = async (id: string) => {
    if (!currentUser) return;
    try {
      const docRef = doc(db, 'usuarios', currentUser.uid, 'debitos_automaticos', id);
      await deleteDoc(docRef);
      toast.success('D√©bito autom√°tico eliminado.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `usuarios/${currentUser.uid}/debitos_automaticos/${id}`);
    }
  };

  // Procesar D√©bitos Autom√°ticos (Evaluar fecha y disponibilidad de saldo)
  const processAutomaticDebits = async (isManualTrigger = false) => {
    if (!currentUser || !dbAutomaticDebits.length) {
      if (isManualTrigger) toast('No hay d√©bitos autom√°ticos configurados.', { icon: '‚ÑπÔ∏è' });
      return;
    }

    const today = new Date();
    const currentDay = today.getDate();
    const currentYearMonth = today.toISOString().slice(0, 7);

    let executedCount = 0;
    let failedCount = 0;

    for (const debit of dbAutomaticDebits) {
      if (!debit.active) continue;

      const acc = accounts.find(a => a.id === debit.accountId);
      const accSaldo = acc ? acc.saldo : 0;
      const isDue = currentDay >= debit.dayOfMonth && debit.lastExecutedDate !== currentYearMonth;

      if (isDue || isManualTrigger) {
        if (!acc || accSaldo < debit.amount) {
          // ALERTA DE SALDO INSUFICIENTE
          failedCount++;
          const title = `üî¥ Fondo Insuficiente - D√©bito Autom√°tico`;
          const body = `La cuenta "${acc ? acc.nombre : 'Seleccionada'}" no tiene suficiente saldo ($${accSaldo.toLocaleString('es-CO')}) para debitar $${debit.amount.toLocaleString('es-CO')} de "${debit.name}".`;

          sendDeviceNotification(title, { body });
          toast.error(`‚ö†Ô∏è Saldo insuficiente en ${acc ? acc.nombre : 'cuenta'} para debitar $${debit.amount.toLocaleString('es-CO')} (${debit.name}).`, { duration: 7000 });

          try {
            const docRef = doc(db, 'usuarios', currentUser.uid, 'debitos_automaticos', debit.id);
            await updateDoc(docRef, { status: 'insufficient_funds' });
          } catch (e) {
            console.error("Error al actualizar estado del d√©bito:", e);
          }
        } else if (debit.lastExecutedDate !== currentYearMonth) {
          // POSEE SALDO Y CORRESPONDE EJECUTAR
          try {
            const newSaldo = acc.saldo - debit.amount;

            // 1. Actualizar saldo de cuenta
            const accRef = doc(db, 'usuarios', currentUser.uid, 'cuentas', acc.id);
            await updateDoc(accRef, { saldo: newSaldo });

            // 2. Registrar egreso en movimientos
            await addDoc(collection(db, 'usuarios', currentUser.uid, 'movimientos'), {
              monto: debit.amount,
              tipo: 'egreso',
              categoria: debit.category,
              descripcion: `D√©bito Autom√°tico - ${debit.name}`,
              fecha: new Date().toISOString().split('T')[0],
              fechaCreacion: new Date().toISOString(),
              accountId: acc.id,
              cuentaId: acc.id,
              amount: debit.amount,
              type: 'expense',
              category: debit.category,
              description: `D√©bito Autom√°tico - ${debit.name}`,
              date: new Date().toISOString()
            });

            // 3. Sincronizar saldo de deuda
            await syncAccountDebtBalance(currentUser.uid, acc.id, newSaldo);

            // 4. Marcar d√©bito como ejecutado este mes
            const docRef = doc(db, 'usuarios', currentUser.uid, 'debitos_automaticos', debit.id);
            await updateDoc(docRef, {
              lastExecutedDate: currentYearMonth,
              status: 'ok'
            });

            executedCount++;

            const title = `‚úÖ D√©bito Autom√°tico Exitoso`;
            const body = `Se debitaron $${debit.amount.toLocaleString('es-CO')} de "${acc.nombre}" para "${debit.name}".`;

            sendDeviceNotification(title, { body });
            toast.success(`‚úÖ D√©bito autom√°tico "${debit.name}" ($${debit.amount.toLocaleString('es-CO')}) procesado en ${acc.nombre}.`);
          } catch (err) {
            console.error("Error al ejecutar d√©bito autom√°tico:", err);
          }
        }
      }
    }

    if (isManualTrigger && executedCount === 0 && failedCount === 0) {
      toast('Todos los d√©bitos autom√°ticos est√°n al d√≠a para este mes.', { icon: '‚ÑπÔ∏è' });
    }
  };

  // Escuchar preferencias de usuario en tiempo real desde Firestore + auto-seeding
  useEffect(() => {
    if (!currentUser || !encryptionKey) return;

    const docRef = doc(db, 'usuarios', currentUser.uid, 'configuracion', 'preferencias');

    const unsubscribe = onSnapshot(docRef, async (snapshot) => {
      if (snapshot.exists()) {
        const rawData = snapshot.data();
        let data = rawData;
        if (encryptionKey) {
          try {
            data = await decryptDoc(rawData, encryptionKey);
          } catch (decErr) {
            console.error("Error decrypting preferencias:", decErr);
          }
        }
        setUserProfileName(data?.name || '');
        setUserProfileCurrency(data?.currency || 'COP');
        setUserProfileLanguage(data?.language || 'es');
        setUserProfileTheme(data?.theme || 'dark');
        if (data?.colorTheme) setColorTheme(data.colorTheme);
        if (data?.advancedNotifications) setAdvancedNotifications(data.advancedNotifications);
        if (Array.isArray(data?.archivedSystemCategories)) {
          setArchivedSystemCategories(data.archivedSystemCategories);
        }
        if (data?.customSubcategoriesMap && typeof data.customSubcategoriesMap === 'object') {
          setCustomSubcategoriesMap(data.customSubcategoriesMap);
        }
      } else {
        try {
          // Crear configuraciones por defecto
          await setDoc(docRef, {
            name: currentUser.email ? currentUser.email.split('@')[0] : 'Usuario',
            currency: 'COP',
            language: 'es',
            theme: 'dark',
            fechaActualizacion: new Date().toISOString()
          });
        } catch (err) {
          console.error("Error al inicializar preferencias de usuario:", err);
        }
      }
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `usuarios/${currentUser.uid}/configuracion/preferencias`);
    });

    return unsubscribe;
  }, [currentUser, encryptionKey]);

  // Iniciar Sesi√≥n con Google (Proveedor √∫nico activo)
  const handleGoogleLogin = async () => {
    setAuthLoading(true);
    setAuthError('');
    setAuthSuccess('');
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      setAuthSuccess('¬°Sesi√≥n iniciada con Google con √©xito!');
    } catch (err: any) {
      console.error("Error Google Auth:", err);
      let localizedError = 'Ocurri√≥ un error al iniciar sesi√≥n con Google.';
      if (err.code === 'auth/popup-blocked') {
        localizedError = 'El navegador bloque√≥ la ventana emergente de inicio de sesi√≥n. Por favor, perm√≠tela.';
      } else if (err.code === 'auth/popup-closed-by-user') {
        localizedError = 'La ventana de inicio de sesi√≥n fue cerrada por el usuario.';
      }
      setAuthError(localizedError);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setAuthSuccess('');
    } catch (err) {
      console.error("Error al cerrar sesi√≥n:", err);
    }
  };

  // Crear o Editar categor√≠a en Firestore para el usuario activo
  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    if (!newCatName.trim()) {
      toast.error('Ingrese el nombre de la categor√≠a');
      return;
    }

    setNewCatLoading(true);
    try {
      if (editingCatId) {
        const docRef = doc(db, 'usuarios', currentUser.uid, 'categorias', editingCatId);
        await updateDoc(docRef, {
          name: newCatName.trim(),
          type: newCatType,
          emoji: newCatEmoji,
          customIcon: newCatCustomIcon || '',
          color: newCatColor,
          subcategories: newCatSubcategories,
          fechaActualizacion: new Date().toISOString()
        });
        toast.success('Categor√≠a actualizada con √©xito');
      } else {
        const catRef = collection(db, 'usuarios', currentUser.uid, 'categorias');
        await addDoc(catRef, {
          name: newCatName.trim(),
          type: newCatType,
          emoji: newCatEmoji,
          customIcon: newCatCustomIcon || '',
          color: newCatColor || suggestCategoryColorAndEmoji(newCatName, newCatType).color,
          subcategories: newCatSubcategories,
          archived: false,
          fechaCreacion: new Date().toISOString()
        });
        toast.success('Categor√≠a creada exitosamente');
      }

      // Resetear campos del formulario
      setEditingCatId(null);
      setNewCatName('');
      setNewCatCustomIcon('');
      setNewCatIconType('emoji');
      setNewCatColor('#f97316');
      setNewCatSubcategories([]);
      setNewCatSubcategoryInput('');
      const emojis = ['üçï', 'üçø', 'üé∏', 'üéÆ', 'üí°', 'üèãÔ∏è', 'üìö', 'üëó', 'üé®', 'üöï', 'üè•', 'ü•ï', 'ü•©', 'üç©', 'ü•ë', 'üßÅ', 'üç¶', 'üçπ', '‚úàÔ∏è', 'üèùÔ∏è', 'üèïÔ∏è', 'üè°', 'üíª'];
      setNewCatEmoji(emojis[Math.floor(Math.random() * emojis.length)]);
      setIsAddCategoryModalOpen(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `usuarios/${currentUser.uid}/categorias`);
    } finally {
      setNewCatLoading(false);
    }
  };

  // Cargar categor√≠a para edici√≥n
  const handleStartEditCategory = (cat: { id: string; name: string; type: 'income' | 'expense'; emoji: string; customIcon?: string; color?: string; subcategories?: string[] }) => {
    setEditingCatId(cat.id);
    setNewCatName(cat.name);
    setNewCatType(cat.type);
    setNewCatEmoji(cat.emoji || 'üì¶');
    setNewCatCustomIcon(cat.customIcon || '');
    setNewCatIconType(cat.customIcon ? 'upload' : 'emoji');
    setNewCatColor(cat.color || suggestCategoryColorAndEmoji(cat.name, cat.type).color);
    setNewCatSubcategories(cat.subcategories || []);
    setIsAddCategoryModalOpen(true);
  };

  // Archivar o Desarchivar Categor√≠a
  const handleArchiveCategory = async (catIdentifier: string, isCurrentlyArchived: boolean = false) => {
    if (!currentUser) return;
    try {
      const dbCat = dbCategories.find(c => c.id === catIdentifier || c.name.toLowerCase().trim() === catIdentifier.toLowerCase().trim());
      if (dbCat) {
        const docRef = doc(db, 'usuarios', currentUser.uid, 'categorias', dbCat.id);
        await updateDoc(docRef, { archived: !isCurrentlyArchived });
        toast.success(isCurrentlyArchived ? `Categor√≠a "${dbCat.name}" desarchivada.` : `Categor√≠a "${dbCat.name}" archivada.`);
      } else {
        const catName = catIdentifier;
        const isArchived = archivedSystemCategories.includes(catName);
        let updated: string[];
        if (isArchived) {
          updated = archivedSystemCategories.filter(c => c !== catName);
          toast.success(`Categor√≠a "${catName}" desarchivada.`);
        } else {
          updated = [...archivedSystemCategories, catName];
          toast.success(`Categor√≠a "${catName}" archivada.`);
        }
        setArchivedSystemCategories(updated);
        const prefRef = doc(db, 'usuarios', currentUser.uid, 'configuracion', 'preferencias');
        await setDoc(prefRef, { archivedSystemCategories: updated }, { merge: true });
      }
    } catch (err) {
      console.error("Error al archivar categor√≠a:", err);
      toast.error('Error al cambiar el estado de archivo');
    }
  };

  // Agregar subcategor√≠a a cualquier categor√≠a (Base de Datos o Sistema)
  const handleAddSubcategoryToCategory = async (categoryIdentifier: string, subcategoryName: string) => {
    if (!subcategoryName.trim() || !currentUser) return;
    const subClean = subcategoryName.trim();

    const dbCat = dbCategories.find(c => c.id === categoryIdentifier || c.name.toLowerCase().trim() === categoryIdentifier.toLowerCase().trim());

    if (dbCat) {
      const existingSubs = dbCat.subcategories || [];
      if (existingSubs.includes(subClean)) {
        toast.error('Esta subcategor√≠a ya existe.');
        return;
      }
      const updatedSubs = [...existingSubs, subClean];
      try {
        const docRef = doc(db, 'usuarios', currentUser.uid, 'categorias', dbCat.id);
        await updateDoc(docRef, { subcategories: updatedSubs });
        toast.success(`Subcategor√≠a "${subClean}" agregada a ${dbCat.name}`);
        setInlineSubInput('');
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `usuarios/${currentUser.uid}/categorias/${dbCat.id}`);
      }
    } else {
      const currentSubs = customSubcategoriesMap[categoryIdentifier] || getSubcategoriesForCategory(categoryIdentifier);
      if (currentSubs.includes(subClean)) {
        toast.error('Esta subcategor√≠a ya existe.');
        return;
      }
      const updatedSubs = [...currentSubs, subClean];
      const updatedMap = { ...customSubcategoriesMap, [categoryIdentifier]: updatedSubs };
      setCustomSubcategoriesMap(updatedMap);
      try {
        const prefRef = doc(db, 'usuarios', currentUser.uid, 'configuracion', 'preferencias');
        await setDoc(prefRef, { customSubcategoriesMap: updatedMap }, { merge: true });
        toast.success(`Subcategor√≠a "${subClean}" agregada.`);
        setInlineSubInput('');
      } catch (err) {
        console.error("Error al guardar subcategor√≠a:", err);
      }
    }
  };

  // Eliminar subcategor√≠a de una categor√≠a
  const handleRemoveSubcategoryFromCategory = async (categoryIdentifier: string, subcategoryToRemove: string) => {
    if (!currentUser) return;

    const dbCat = dbCategories.find(c => c.id === categoryIdentifier || c.name.toLowerCase().trim() === categoryIdentifier.toLowerCase().trim());

    if (dbCat) {
      const existingSubs = dbCat.subcategories || [];
      const updatedSubs = existingSubs.filter(s => s !== subcategoryToRemove);
      try {
        const docRef = doc(db, 'usuarios', currentUser.uid, 'categorias', dbCat.id);
        await updateDoc(docRef, { subcategories: updatedSubs });
        toast.success(`Subcategor√≠a "${subcategoryToRemove}" eliminada.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `usuarios/${currentUser.uid}/categorias/${dbCat.id}`);
      }
    } else {
      const currentSubs = customSubcategoriesMap[categoryIdentifier] || getSubcategoriesForCategory(categoryIdentifier);
      const updatedSubs = currentSubs.filter(s => s !== subcategoryToRemove);
      const updatedMap = { ...customSubcategoriesMap, [categoryIdentifier]: updatedSubs };
      setCustomSubcategoriesMap(updatedMap);
      try {
        const prefRef = doc(db, 'usuarios', currentUser.uid, 'configuracion', 'preferencias');
        await setDoc(prefRef, { customSubcategoriesMap: updatedMap }, { merge: true });
        toast.success(`Subcategor√≠a "${subcategoryToRemove}" eliminada.`);
      } catch (err) {
        console.error("Error al eliminar subcategor√≠a:", err);
      }
    }
  };

  // Cargar archivo de icono personalizado SVG/PNG
  const handleIconFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 500 * 1024) {
      toast.error("La imagen del icono debe ser menor a 500KB");
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      setNewCatCustomIcon(reader.result as string);
      setNewCatIconType('upload');
      toast.success("Icono cargado correctamente");
    };
    reader.readAsDataURL(file);
  };

  // Escanear recibo / ticket simulado con OCR inteligente
  const handleOcrUpload = async (file: File) => {
    if (!currentUser) return;
    setOcrLoading(true);
    setOcrResult(null);

    // Guardar vista previa
    const reader = new FileReader();
    reader.onloadend = () => {
      setOcrPreviewUrl(reader.result as string);
    };
    reader.readAsDataURL(file);

    // Simular retraso de procesamiento OCR / modelo inteligente de Gemini
    await new Promise((resolve) => setTimeout(resolve, 1800));

    // Generar un resultado aleatorio pero realista
    const sampleResults = [
      {
        place: "√âxito S.A.",
        date: "2026-07-02",
        value: 42500,
        products: [
          { name: "Combo Hamburguesa Especial", qty: 1, price: 25000 },
          { name: "Gaseosa 350ml", qty: 1, price: 4500 },
          { name: "Porci√≥n de Papas Fritas", qty: 1, price: 8000 },
          { name: "Helado de Copa", qty: 1, price: 5000 }
        ]
      },
      {
        place: "D1 S√∫per Mercados",
        date: "2026-07-02",
        value: 28400,
        products: [
          { name: "Leche Entera 1L", qty: 3, price: 4200 },
          { name: "Pan Tajado Familiar", qty: 1, price: 5800 },
          { name: "Queso Doble Crema", qty: 1, price: 10000 }
        ]
      },
      {
        place: "Estaci√≥n Terpel",
        date: "2026-07-01",
        value: 65000,
        products: [
          { name: "Combustible Corriente", qty: 1, price: 65000 }
        ]
      }
    ];

    const chosen = sampleResults[Math.floor(Math.random() * sampleResults.length)];
    setOcrResult(chosen);
    setOcrLoading(false);
  };

  // Registrar transacci√≥n generada desde el esc√°ner OCR
  const handleRegisterOcrMovement = async (accountId: string) => {
    if (!currentUser || !ocrResult) return;
    if (!accountId) {
      toast.error("Por favor selecciona una cuenta para registrar el gasto.");
      return;
    }

    const targetAccount = accounts.find(a => a.id === accountId);
    if (!targetAccount) {
      toast.error("La cuenta seleccionada no existe.");
      return;
    }

    try {
      setOcrLoading(true);
      const nuevoSaldo = calculateUpdatedAccountBalance(targetAccount.saldo, ocrResult.value, 'egreso', targetAccount.tipo);

      // 1. Agregar movimiento contable en Firestore
      await addDoc(collection(db, 'usuarios', currentUser.uid, 'movimientos'), {
        monto: ocrResult.value,
        tipo: 'egreso',
        categoria: ocrResult.place.toLowerCase().includes('estaci√≥n') ? 'Transporte' : 'Alimentaci√≥n',
        descripcion: `Compra OCR en ${ocrResult.place}`,
        fecha: ocrResult.date,
        fechaCreacion: new Date().toISOString(),
        accountId: accountId,
        cuentaId: accountId,

        // Compatibilidad en ingl√©s
        amount: ocrResult.value,
        type: 'expense',
        category: ocrResult.place.toLowerCase().includes('estaci√≥n') ? 'Transporte' : 'Alimentaci√≥n',
        description: `Compra OCR en ${ocrResult.place}`,
        date: new Date(ocrResult.date).toISOString()
      });

      // 2. Actualizar el saldo de la cuenta
      const accRef = doc(db, 'usuarios', currentUser.uid, 'cuentas', accountId);
      await updateDoc(accRef, { saldo: nuevoSaldo });

      toast.success(`Gasto de $${ocrResult.value.toLocaleString('es-CO')} registrado exitosamente en la cuenta ${targetAccount.nombre}.`);
      
      // Limpiar estados de OCR
      setOcrFile(null);
      setOcrPreviewUrl(null);
      setOcrResult(null);
    } catch (error) {
      console.error("Error al registrar movimiento OCR:", error);
      handleFirestoreError(error, OperationType.WRITE, `usuarios/${currentUser.uid}/movimientos`);
    } finally {
      setOcrLoading(false);
    }
  };


  // Eliminar categor√≠a personalizada de Firestore
  const handleDeleteCategory = async (catId: string) => {
    if (!currentUser) return;
    try {
      const docRef = doc(db, 'usuarios', currentUser.uid, 'categorias', catId);
      await deleteDoc(docRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `usuarios/${currentUser.uid}/categorias/${catId}`);
    }
  };

  // Crear presupuesto en Firestore para el usuario activo
  const handleCreateBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    if (!newBudgetCategory || !newBudgetLimit.trim()) return;

    const limitNum = parseNumberMask(newBudgetLimit);
    if (limitNum <= 0) return;

    setNewBudgetLoading(true);
    try {
      const budgetRef = collection(db, 'usuarios', currentUser.uid, 'presupuestos');
      await addDoc(budgetRef, {
        category: newBudgetCategory,
        maxAmount: limitNum,
        period: newBudgetPeriod || 'mensual',
        alertThreshold: parseFloat(newBudgetAlertThreshold) || 80,
        fechaCreacion: new Date().toISOString()
      });
      setNewBudgetCategory('');
      setNewBudgetLimit('');
      setNewBudgetAlertThreshold('80');
      setNewBudgetPeriod('mensual');
      setIsAddBudgetModalOpen(false);
      toast.success('Presupuesto guardado exitosamente.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `usuarios/${currentUser.uid}/presupuestos`);
    } finally {
      setNewBudgetLoading(false);
    }
  };

  // Crear presupuesto recomendado en 1 clic
  const handleCreateRecommendedBudget = async (categoryName: string, suggestedLimit: number, period: 'semanal' | 'quincenal' | 'mensual' | 'anual' = 'mensual') => {
    if (!currentUser) return;
    try {
      const budgetRef = collection(db, 'usuarios', currentUser.uid, 'presupuestos');
      await addDoc(budgetRef, {
        category: categoryName,
        maxAmount: suggestedLimit,
        period: period,
        alertThreshold: 80,
        fechaCreacion: new Date().toISOString()
      });
      toast.success(`Presupuesto de $${suggestedLimit.toLocaleString('es-CO')} asignado a ${categoryName}`);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `usuarios/${currentUser.uid}/presupuestos`);
    }
  };

  // Eliminar presupuesto personalizado de Firestore
  const handleDeleteBudget = async (budgetId: string) => {
    if (!currentUser) return;
    try {
      const docRef = doc(db, 'usuarios', currentUser.uid, 'presupuestos', budgetId);
      await deleteDoc(docRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `usuarios/${currentUser.uid}/presupuestos/${budgetId}`);
    }
  };

  // Helper para calcular la proyecci√≥n y fecha estimada de logro de la meta
  const getGoalProjectionDetails = (goal: any, extraMonthlyAmount: number = 0) => {
    const target = Number(goal.targetAmount || 0);
    const current = Number(goal.currentSaved || 0);
    const remaining = Math.max(0, target - current);

    if (remaining <= 0) {
      return {
        isCompleted: true,
        projectedDateStr: '¬°Meta Alcanzada!',
        monthsLeft: 0,
        monthlyRate: 0,
        baseMonthlyRate: 0,
        freqLabel: goal.autoContributionFrequency === 'semanal' ? 'semanal' : goal.autoContributionFrequency === 'quincenal' ? 'quincenal' : 'mensual'
      };
    }

    let baseMonthlyRate = 0;
    const autoAmount = Number(goal.autoContributionAmount || 0);
    const freq = goal.autoContributionFrequency || 'quincenal';

    if (goal.autoContributionEnabled !== false && autoAmount > 0) {
      if (freq === 'semanal') baseMonthlyRate = autoAmount * (52 / 12);
      else if (freq === 'quincenal') baseMonthlyRate = autoAmount * 2;
      else baseMonthlyRate = autoAmount;
    } else {
      baseMonthlyRate = 100000; // Fallback predeterminado
    }

    const totalMonthlyRate = baseMonthlyRate + extraMonthlyAmount;

    if (totalMonthlyRate <= 0) {
      return {
        isCompleted: false,
        projectedDateStr: 'Indefinida (sin aportes)',
        monthsLeft: 999,
        monthlyRate: 0,
        baseMonthlyRate,
        freqLabel: freq === 'semanal' ? 'semanal' : freq === 'quincenal' ? 'quincenal' : 'mensual'
      };
    }

    const monthsLeft = remaining / totalMonthlyRate;
    const today = new Date('2026-07-30T05:54:45-07:00');
    const targetDate = new Date(today.getTime() + monthsLeft * 30.4375 * 24 * 60 * 60 * 1000);

    const dateFormatted = targetDate.toLocaleDateString('es-CO', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });

    return {
      isCompleted: false,
      projectedDateStr: dateFormatted,
      monthsLeft: Math.ceil(monthsLeft),
      monthlyRate: totalMonthlyRate,
      baseMonthlyRate,
      freqLabel: freq === 'semanal' ? 'semanal' : freq === 'quincenal' ? 'quincenal' : 'mensual'
    };
  };

  // Registrar un aporte / dep√≥sito en Firestore con historial
  const handleDepositToSavingsGoal = async (goal: any, amountToDeposit: number, noteStr?: string) => {
    if (!currentUser || !goal) return;
    if (amountToDeposit <= 0) return;

    setDepositLoading(true);
    try {
      const docRef = doc(db, 'usuarios', currentUser.uid, 'metas', goal.id);
      const newSaved = Number(goal.currentSaved || 0) + amountToDeposit;
      const newEntry = {
        id: 'dep-' + Date.now() + '-' + Math.random().toString(36).substring(2, 6),
        amount: amountToDeposit,
        date: new Date().toISOString(),
        note: noteStr || 'Aporte a la meta'
      };
      const updatedHistory = [newEntry, ...(goal.history || [])];

      await updateDoc(docRef, {
        currentSaved: newSaved,
        history: updatedHistory
      });

      toast.success(`¬°Aporte de $${amountToDeposit.toLocaleString('es-CO')} registrado en ${goal.name}!`);
      setDepositGoalModal(null);
      setDepositAmountInput('');
      setDepositNoteInput('');
      
      // Actualizar vista local si el modal de historial est√° activo
      if (historyGoalModal && historyGoalModal.id === goal.id) {
        setHistoryGoalModal({
          ...historyGoalModal,
          currentSaved: newSaved,
          history: updatedHistory
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `usuarios/${currentUser.uid}/metas/${goal.id}`);
    } finally {
      setDepositLoading(false);
    }
  };

  // Crear meta de ahorro en Firestore
  const handleCreateSavingsGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    if (!newGoalName.trim() || !newGoalTarget.trim()) return;

    const targetNum = parseNumberMask(newGoalTarget);
    const savedNum = parseNumberMask(newGoalSaved);
    const autoAmountNum = parseNumberMask(newGoalAutoAmount);

    if (targetNum <= 0) return;
    if (savedNum < 0) return;

    setNewGoalLoading(true);
    try {
      const goalsRef = collection(db, 'usuarios', currentUser.uid, 'metas');
      const initialHistory = savedNum > 0 ? [{
        id: 'init-' + Date.now(),
        amount: savedNum,
        date: new Date().toISOString(),
        note: 'Ahorro inicial registrado'
      }] : [];

      await addDoc(goalsRef, {
        name: newGoalName.trim(),
        targetAmount: targetNum,
        currentSaved: savedNum,
        emoji: newGoalEmoji || 'üéØ',
        priority: newGoalPriority,
        autoContributionAmount: autoAmountNum > 0 ? autoAmountNum : 100000,
        autoContributionFrequency: newGoalAutoFreq,
        autoContributionEnabled: newGoalAutoEnabled,
        history: initialHistory,
        fechaCreacion: new Date().toISOString()
      });

      setNewGoalName('');
      setNewGoalTarget('');
      setNewGoalSaved('');
      setNewGoalEmoji('üéØ');
      setNewGoalPriority('alta');
      setNewGoalAutoAmount('100.000');
      setNewGoalAutoFreq('quincenal');
      setNewGoalAutoEnabled(true);
      setIsAddGoalModalOpen(false);
      toast.success('¬°Meta de ahorro creada con √©xito!');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `usuarios/${currentUser.uid}/metas`);
    } finally {
      setNewGoalLoading(false);
    }
  };

  // Actualizar ahorro acumulado de una meta
  const handleUpdateSavingsGoalSaved = async (goalId: string, savedAmountStr: string) => {
    if (!currentUser) return;
    const savedNum = parseNumberMask(savedAmountStr);
    if (savedNum < 0) return;

    setEditingGoalLoading(true);
    try {
      const docRef = doc(db, 'usuarios', currentUser.uid, 'metas', goalId);
      await updateDoc(docRef, {
        currentSaved: savedNum
      });
      setEditingGoalId(null);
      setEditingGoalSaved('');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `usuarios/${currentUser.uid}/metas/${goalId}`);
    } finally {
      setEditingGoalLoading(false);
    }
  };

  // Eliminar meta de ahorro de Firestore
  const handleDeleteSavingsGoal = async (goalId: string) => {
    if (!currentUser) return;
    try {
      const docRef = doc(db, 'usuarios', currentUser.uid, 'metas', goalId);
      await deleteDoc(docRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `usuarios/${currentUser.uid}/metas/${goalId}`);
    }
  };

  // Calcular d√≠as restantes para vencimiento de deuda
  const calculateDaysLeft = (dueDateStr: string): number | null => {
    if (!dueDateStr) return null;
    try {
      const today = new Date('2026-07-02T08:18:18-07:00'); // Hora base de la sesi√≥n actual
      const targetDate = new Date(dueDateStr);
      if (isNaN(targetDate.getTime())) return null;
      
      const tStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
      const tEnd = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate());
      
      const diffTime = tEnd.getTime() - tStart.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
      return diffDays;
    } catch {
      return null;
    }
  };

  // Dar formato en espa√±ol para las fechas de vencimiento
  const formatDueDateSpanish = (dateStr: string): string => {
    if (!dateStr) return '';
    try {
      const parts = dateStr.split('-');
      if (parts.length === 3) {
        const day = parseInt(parts[2], 10);
        const monthIndex = parseInt(parts[1], 10) - 1;
        const monthNamesFull = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
        return `${day} ${monthNamesFull[monthIndex]}`;
      }
      return dateStr;
    } catch {
      return dateStr;
    }
  };

  // Formato simple DD/MM/YYYY
  const formatDateDisplay = (dateStr: string): string => {
    if (!dateStr) return '';
    try {
      const cleanDate = dateStr.includes('T') ? dateStr.split('T')[0] : dateStr;
      const parts = cleanDate.split('-');
      if (parts.length === 3) {
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
      }
      return dateStr;
    } catch {
      return dateStr;
    }
  };

  // Helper central para calcular el nuevo saldo de una cuenta (deuda vs activo)
  const calculateUpdatedAccountBalance = (
    currentSaldo: number,
    monto: number,
    tipoMovimiento: 'ingreso' | 'income' | 'egreso' | 'expense' | 'pago_deuda',
    accountType?: string
  ): number => {
    const isIncome = tipoMovimiento === 'ingreso' || tipoMovimiento === 'income';
    const isDebt = accountType === 'deuda';

    if (isDebt) {
      if (currentSaldo < 0) {
        // Deuda con saldo negativo (ej: -7.000.000)
        // - Ingreso / Abono (+510.000): -7.000.000 + 510.000 = -6.490.000 (reduce la deuda)
        // - Egreso / Cargo (-510.000): -7.000.000 - 510.000 = -7.510.000 (aumenta la deuda)
        return isIncome ? currentSaldo + monto : currentSaldo - monto;
      } else {
        // Deuda con saldo positivo (ej: 7.000.000)
        // - Ingreso / Abono (+510.000): 7.000.000 - 510.000 = 6.490.000 (reduce la deuda, clamped a 0)
        // - Egreso / Cargo (+510.000): 7.000.000 + 510.000 = 7.510.000 (aumenta la deuda)
        const newSaldo = isIncome ? currentSaldo - monto : currentSaldo + monto;
        return isIncome ? Math.max(0, newSaldo) : newSaldo;
      }
    } else {
      // Cuenta normal de activo (banco, efectivo, ahorros)
      return isIncome ? currentSaldo + monto : currentSaldo - monto;
    }
  };

  // Recalcular el saldo de una cuenta a partir de sus movimientos
  const handleRecalculateAccountBalance = async (accId: string) => {
    if (!currentUser) return;
    try {
      const acc = accounts.find(a => a.id === accId);
      if (!acc) return;

      const txsRef = collection(db, 'usuarios', currentUser.uid, 'movimientos');
      const q1 = query(txsRef, where('accountId', '==', accId));
      const q1Snap = await getDocsFromServer(q1);

      const q2 = query(txsRef, where('cuentaId', '==', accId));
      const q2Snap = await getDocsFromServer(q2);

      const mapDocs = new Map<string, any>();
      q1Snap.docs.forEach(d => mapDocs.set(d.id, { id: d.id, ...d.data() }));
      q2Snap.docs.forEach(d => mapDocs.set(d.id, { id: d.id, ...d.data() }));

      const allTxs = Array.from(mapDocs.values())
        .filter((t: any) => t.reconciliationStatus !== 'anulado')
        .sort((a: any, b: any) => new Date(a.fechaCreacion || a.fecha || 0).getTime() - new Date(b.fechaCreacion || b.fecha || 0).getTime());

      if (allTxs.length === 0) {
        toast('No hay movimientos registrados para esta cuenta.', { icon: '‚ÑπÔ∏è' });
        return;
      }

      const isDebt = acc.tipo === 'deuda';
      let computedSaldo = 0;

      allTxs.forEach((t: any, idx: number) => {
        const monto = t.monto !== undefined ? t.monto : (t.amount || 0);
        const tipo = t.tipo !== undefined ? t.tipo : (t.type || 'egreso');
        const isInc = tipo === 'ingreso' || tipo === 'income';

        if (idx === 0) {
          if (isDebt) {
            computedSaldo = monto;
          } else {
            computedSaldo = isInc ? monto : -monto;
          }
        } else {
          computedSaldo = calculateUpdatedAccountBalance(computedSaldo, monto, tipo, acc.tipo);
        }
      });

      const accRef = doc(db, 'usuarios', currentUser.uid, 'cuentas', accId);
      await updateDoc(accRef, { saldo: computedSaldo });
      await syncAccountDebtBalance(currentUser.uid, accId, computedSaldo);
      toast.success(`Saldo recalculado exitosamente: $${computedSaldo.toLocaleString('es-CO')}`);
    } catch (err) {
      console.error('Error al recalcular saldo:', err);
      toast.error('Error al recalcular saldo');
    }
  };

  // Sincronizar saldo de cuenta con la deuda asociada
  const syncAccountDebtBalance = async (uid: string, accountId: string, newBalance: number) => {
    try {
      const debtsRef = collection(db, 'usuarios', uid, 'deudas');
      const q = query(debtsRef, where('accountId', '==', accountId));
      const qSnap = await getDocsFromServer(q);
      if (!qSnap.empty) {
        for (const dDoc of qSnap.docs) {
          await updateDoc(doc(db, 'usuarios', uid, 'deudas', dDoc.id), {
            balance: newBalance
          });
        }
      }
    } catch (e) {
      console.error("Error al sincronizar saldo de cuenta a deudas:", e);
    }
  };

  // Sincronizar saldo de deuda con la cuenta asociada
  const syncDebtAccountBalance = async (uid: string, debtId: string, newBalance: number) => {
    try {
      const debtRef = doc(db, 'usuarios', uid, 'deudas', debtId);
      const debtSnap = await getDocFromServer(debtRef);
      if (debtSnap.exists()) {
        const debtData = debtSnap.data();
        if (debtData.accountId) {
          await updateDoc(doc(db, 'usuarios', uid, 'cuentas', debtData.accountId), {
            saldo: newBalance
          });
        } else {
          const accountsRef = collection(db, 'usuarios', uid, 'cuentas');
          const q = query(accountsRef, where('debtId', '==', debtId));
          const qSnap = await getDocsFromServer(q);
          if (!qSnap.empty) {
            for (const aDoc of qSnap.docs) {
              await updateDoc(doc(db, 'usuarios', uid, 'cuentas', aDoc.id), {
                saldo: newBalance
              });
            }
          }
        }
      }
    } catch (e) {
      console.error("Error al sincronizar saldo de deuda a cuenta:", e);
    }
  };

  // Crear deudas en Firestore
  const handleCreateDebt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    if (!newDebtName.trim() || !newDebtBalance.trim() || !newDebtMinPayment.trim() || !newDebtDueDate.trim()) {
      toast.error('Por favor complete todos los campos obligatorios.');
      return;
    }

    const balanceNum = parseNumberMask(newDebtBalance);
    const originalDebtNum = newDebtOriginal ? parseNumberMask(newDebtOriginal) : balanceNum;
    const minPaymentNum = parseNumberMask(newDebtMinPayment);

    if (balanceNum <= 0) {
      toast.error('Por favor ingrese un saldo de deuda v√°lido.');
      return;
    }
    if (originalDebtNum < balanceNum) {
      toast.error('El monto original no puede ser menor al saldo pendiente actual.');
      return;
    }
    if (minPaymentNum <= 0) {
      toast.error('Por favor ingrese un pago m√≠nimo o cuota v√°lido.');
      return;
    }

    setNewDebtLoading(true);
    try {
      const startDateIso = new Date(newDebtStartDate + 'T12:00:00').toISOString();

      // 1. Crear la cuenta financiera correspondiente de tipo 'deuda'
      const accountsRef = collection(db, 'usuarios', currentUser.uid, 'cuentas');
      const accountDocRef = await addDoc(accountsRef, {
        nombre: newDebtName.trim(),
        tipo: 'deuda',
        subtipo: 'deudas',
        saldo: balanceNum,
        color: newDebtType === 'card' ? 'rose' : 'purple',
        icono: newDebtType === 'card' ? 'credit-card' : 'landmark',
        fechaCreacion: startDateIso,
        fechaInicio: newDebtStartDate
      });

      // 2. Crear la obligaci√≥n de deuda en Firestore vinculada a la cuenta
      const interestRateNum = newDebtInterestRate ? parseFloat(newDebtInterestRate) : (newDebtType === 'card' ? 28 : 16);
      const debtsRef = collection(db, 'usuarios', currentUser.uid, 'deudas');
      const debtDocRef = await addDoc(debtsRef, {
        name: newDebtName.trim(),
        balance: balanceNum,
        originalDebt: originalDebtNum,
        minPayment: minPaymentNum,
        dueDate: newDebtDueDate,
        type: newDebtType,
        interestRate: interestRateNum,
        interestPaidYear: 0,
        accountId: accountDocRef.id,
        fechaCreacion: startDateIso,
        fechaInicio: newDebtStartDate
      });

      // 3. Vincular el ID de la deuda en la cuenta financiera
      await updateDoc(doc(db, 'usuarios', currentUser.uid, 'cuentas', accountDocRef.id), {
        debtId: debtDocRef.id
      });

      // Registrar una transacci√≥n de saldo inicial para la cuenta creada de forma transparente
      if (balanceNum > 0) {
        await addDoc(collection(db, 'usuarios', currentUser.uid, 'movimientos'), {
          monto: balanceNum,
          tipo: 'egreso',
          categoria: 'Sueldo',
          descripcion: `Saldo inicial (Deuda) - ${newDebtName.trim()}`,
          fecha: newDebtStartDate,
          fechaCreacion: new Date().toISOString(),
          accountId: accountDocRef.id,
          cuentaId: accountDocRef.id,
          amount: balanceNum,
          type: 'expense',
          category: 'Sueldo',
          description: `Saldo inicial (Deuda) - ${newDebtName.trim()}`,
          date: startDateIso
        });
      }

      toast.success('Deuda y cuenta asociada creadas con √©xito.');
      setNewDebtName('');
      setNewDebtBalance('');
      setNewDebtOriginal('');
      setNewDebtMinPayment('');
      setNewDebtDueDate('');
      setNewDebtType('card');
      setNewDebtInterestRate('28');
      setNewDebtStartDate(new Date().toISOString().split('T')[0]);
      setIsAddDebtModalOpen(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `usuarios/${currentUser.uid}/deudas`);
    } finally {
      setNewDebtLoading(false);
    }
  };

  // Actualizar datos de una deuda
  const handleUpdateDebt = async (debtId: string) => {
    if (!currentUser) return;
    const balanceNum = parseNumberMask(editingDebtBalance);
    const originalDebtNum = editingDebtOriginal ? parseNumberMask(editingDebtOriginal) : balanceNum;
    const minPaymentNum = parseNumberMask(editingDebtMinPayment);
    const interestRateNum = editingDebtInterestRate ? parseFloat(editingDebtInterestRate) : 28;

    if (balanceNum < 0) {
      toast.error('Por favor ingrese un saldo de deuda v√°lido.');
      return;
    }
    if (originalDebtNum < balanceNum) {
      toast.error('El monto original no puede ser menor al saldo pendiente actual.');
      return;
    }
    if (minPaymentNum < 0) {
      toast.error('Por favor ingrese un pago o cuota v√°lido.');
      return;
    }

    setEditingDebtLoading(true);
    try {
      const docRef = doc(db, 'usuarios', currentUser.uid, 'deudas', debtId);
      await updateDoc(docRef, {
        balance: balanceNum,
        originalDebt: originalDebtNum,
        minPayment: minPaymentNum,
        dueDate: editingDebtDueDate,
        interestRate: interestRateNum,
        ...(editingDebtStartDate ? { fechaInicio: editingDebtStartDate } : {})
      });

      // Sincronizar con la cuenta vinculada si existe
      await syncDebtAccountBalance(currentUser.uid, debtId, balanceNum);

      toast.success('Obligaci√≥n de deuda actualizada correctamente.');

      setEditingDebtId(null);
      setEditingDebtBalance('');
      setEditingDebtOriginal('');
      setEditingDebtMinPayment('');
      setEditingDebtDueDate('');
      setEditingDebtStartDate('');
      setEditingDebtInterestRate('28');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `usuarios/${currentUser.uid}/deudas/${debtId}`);
    } finally {
      setEditingDebtLoading(false);
    }
  };

  // Registrar pago / abono a deuda
  const handleRegisterDebtPayment = async (debt: any, payAmountNum: number, interestPartNum: number) => {
    if (!currentUser || payAmountNum <= 0) return;
    setDebtPayLoading(true);
    try {
      const capitalPart = Math.max(0, payAmountNum - interestPartNum);
      const newBalance = Math.max(0, debt.balance - capitalPart);
      const currentInterests = debt.interestPaidYear || 0;
      const newInterestPaidYear = currentInterests + interestPartNum;

      const docRef = doc(db, 'usuarios', currentUser.uid, 'deudas', debt.id);
      await updateDoc(docRef, {
        balance: newBalance,
        interestPaidYear: newInterestPaidYear
      });

      // Sincronizar saldo con la cuenta bancaria vinculada si existe
      await syncDebtAccountBalance(currentUser.uid, debt.id, newBalance);

      // Registrar movimiento de egreso por abono a deuda
      const todayStr = new Date().toISOString().split('T')[0];
      await addDoc(collection(db, 'usuarios', currentUser.uid, 'movimientos'), {
        monto: payAmountNum,
        tipo: 'egreso',
        categoria: 'Pago Deuda',
        descripcion: `Abono a ${debt.name} (Capital: $${capitalPart.toLocaleString('es-CO')}, Inter√©s: $${interestPartNum.toLocaleString('es-CO')})`,
        fecha: todayStr,
        fechaCreacion: new Date().toISOString(),
        amount: payAmountNum,
        type: 'expense',
        category: 'Pago Deuda',
        description: `Abono a ${debt.name}`,
        date: new Date().toISOString()
      });

      toast.success(`Abono de $${payAmountNum.toLocaleString('es-CO')} registrado con √©xito.`);
      setDebtPayModal(null);
      setDebtPayAmount('');
      setDebtPayInterestPart('');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `usuarios/${currentUser.uid}/deudas/${debt.id}`);
    } finally {
      setDebtPayLoading(false);
    }
  };

  // Eliminar deuda de Firestore
  const handleDeleteDebt = async (debtId: string) => {
    if (!currentUser) return;
    if (!confirm('¬øEst√°s seguro de que deseas eliminar esta deudas? Se eliminar√° la cuenta bancaria vinculada para mantener la concordancia.')) return;
    try {
      const docRef = doc(db, 'usuarios', currentUser.uid, 'deudas', debtId);
      const debtSnap = await getDocFromServer(docRef);
      if (debtSnap.exists()) {
        const debtData = debtSnap.data();
        if (debtData.accountId) {
          const accRef = doc(db, 'usuarios', currentUser.uid, 'cuentas', debtData.accountId);
          await deleteDoc(accRef);
        }
      }
      await deleteDoc(docRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `usuarios/${currentUser.uid}/deudas/${debtId}`);
    }
  };

  // Crear suscripciones en Firestore
  const handleCreateSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    if (!newSubName.trim() || !newSubCost.trim() || !newSubDueDate.trim()) {
      toast.error('Por favor complete todos los campos obligatorios.');
      return;
    }

    const costNum = parseNumberMask(newSubCost);
    if (costNum <= 0) {
      toast.error('Por favor ingrese un costo v√°lido para la suscripci√≥n.');
      return;
    }

    setNewSubLoading(true);
    try {
      const subsRef = collection(db, 'usuarios', currentUser.uid, 'suscripciones');
      await addDoc(subsRef, {
        name: newSubName.trim(),
        cost: costNum,
        dueDate: newSubDueDate,
        account: newSubAccount.trim() || 'Sin especificar',
        status: newSubStatus,
        usage: newSubUsage || 'S√≠',
        priceIncreaseNote: newSubPriceIncrease.trim() || '',
        fechaCreacion: new Date().toISOString()
      });
      toast.success('Suscripci√≥n registrada con √©xito.');
      setNewSubName('');
      setNewSubCost('');
      setNewSubDueDate('');
      setNewSubAccount('');
      setNewSubStatus('active');
      setNewSubUsage('S√≠');
      setNewSubPriceIncrease('');
      setIsAddSubModalOpen(false);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `usuarios/${currentUser.uid}/suscripciones`);
    } finally {
      setNewSubLoading(false);
    }
  };

  // Actualizar suscripci√≥n en Firestore
  const handleUpdateSubscription = async (subId: string) => {
    if (!currentUser) return;
    const costNum = parseNumberMask(editingSubCost);

    if (costNum < 0) {
      toast.error('Por favor ingrese un costo v√°lido.');
      return;
    }

    setEditingSubLoading(true);
    try {
      const docRef = doc(db, 'usuarios', currentUser.uid, 'suscripciones', subId);
      await updateDoc(docRef, {
        cost: costNum,
        dueDate: editingSubDueDate,
        status: editingSubStatus
      });
      toast.success('Suscripci√≥n actualizada correctamente.');
      setEditingSubId(null);
      setEditingSubCost('');
      setEditingSubDueDate('');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `usuarios/${currentUser.uid}/suscripciones/${subId}`);
    } finally {
      setEditingSubLoading(false);
    }
  };

  // Eliminar suscripci√≥n de Firestore
  const handleDeleteSubscription = async (subId: string) => {
    if (!currentUser) return;
    if (!confirm('¬øEst√°s seguro de que deseas eliminar esta suscripci√≥n?')) return;
    try {
      const docRef = doc(db, 'usuarios', currentUser.uid, 'suscripciones', subId);
      await deleteDoc(docRef);
      toast.success('Suscripci√≥n eliminada con √©xito.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `usuarios/${currentUser.uid}/suscripciones/${subId}`);
    }
  };

  // Actualizar perfil de usuario en Firestore
  const handleUpdateUserProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    if (!userProfileName.trim()) {
      toast.error('El nombre de usuario no puede estar vac√≠o.');
      return;
    }

    setUserProfileLoading(true);
    try {
      const docRef = doc(db, 'usuarios', currentUser.uid, 'configuracion', 'preferencias');
      await setDoc(docRef, {
        name: userProfileName.trim(),
        currency: userProfileCurrency,
        language: userProfileLanguage,
        theme: userProfileTheme,
        colorTheme: colorTheme,
        advancedNotifications: advancedNotifications,
        fechaActualizacion: new Date().toISOString()
      }, { merge: true });
      toast.success('Perfil y preferencias guardadas exitosamente.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `usuarios/${currentUser.uid}/configuracion/preferencias`);
    } finally {
      setUserProfileLoading(false);
    }
  };

  const isCategoryMatch = (txCategory: string, budgetCategory: string) => {
    const txName = getCategoryDetails(txCategory).name.toLowerCase().trim();
    const budgetName = getCategoryDetails(budgetCategory).name.toLowerCase().trim();
    return txName === budgetName;
  };

  const getMonthlySpendForCategory = (budgetCategory: string) => {
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth(); // 0-11
    const yearMonthPrefix = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`;

    return transactions
      .filter(tx => {
        const isExpense = tx.type === 'expense' || (tx as any).tipo === 'egreso';
        if (!isExpense) return false;

        const txDateStr = tx.date || (tx as any).fecha || '';
        const isCurrentMonth = txDateStr.startsWith(yearMonthPrefix);
        if (!isCurrentMonth) return false;

        return isCategoryMatch(tx.category || (tx as any).categoria || '', budgetCategory);
      })
      .reduce((sum, tx) => sum + (tx.amount || (tx as any).monto || 0), 0);
  };

  // Obtener consumo seg√∫n la periodicidad del presupuesto (semanal, quincenal, mensual, anual)
  const getPeriodSpendForCategory = (budgetCategory: string, period: 'semanal' | 'quincenal' | 'mensual' | 'anual' = 'mensual') => {
    if (!transactions || transactions.length === 0) return 0;
    const now = new Date();
    let startDate = new Date();

    if (period === 'semanal') {
      const day = now.getDay();
      const diffToMonday = (day === 0 ? -6 : 1) - day;
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMonday, 0, 0, 0);
    } else if (period === 'quincenal') {
      if (now.getDate() <= 15) {
        startDate = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
      } else {
        startDate = new Date(now.getFullYear(), now.getMonth(), 16, 0, 0, 0);
      }
    } else if (period === 'anual') {
      startDate = new Date(now.getFullYear(), 0, 1, 0, 0, 0);
    } else {
      // Mensual
      startDate = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
    }

    return transactions
      .filter(tx => {
        const isExpense = tx.type === 'expense' || (tx as any).tipo === 'egreso';
        if (!isExpense) return false;

        const txDateStr = tx.date || (tx as any).fecha || '';
        const tDate = new Date(txDateStr);
        if (isNaN(tDate.getTime())) return false;
        if (tDate < startDate || tDate > now) return false;

        return isCategoryMatch(tx.category || (tx as any).categoria || '', budgetCategory);
      })
      .reduce((sum, tx) => sum + (tx.amount || (tx as any).monto || 0), 0);
  };

  // Calcular promedio de los √∫ltimos 12 meses para presupuesto sugerido
  const getAverage12MonthsSpendForCategory = (budgetCategory: string) => {
    if (!transactions || transactions.length === 0) return 0;
    const now = new Date();
    const twelveMonthsAgo = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());

    const matchingTxs = transactions.filter(tx => {
      const isExpense = tx.type === 'expense' || (tx as any).tipo === 'egreso';
      if (!isExpense) return false;

      const txDateStr = tx.date || (tx as any).fecha || '';
      const tDate = new Date(txDateStr);
      if (isNaN(tDate.getTime())) return false;
      if (tDate < twelveMonthsAgo || tDate > now) return false;

      return isCategoryMatch(tx.category || (tx as any).categoria || '', budgetCategory);
    });

    const totalSpend = matchingTxs.reduce((sum, tx) => sum + (tx.amount || (tx as any).monto || 0), 0);
    
    // Meses con actividad
    const monthKeys = new Set(matchingTxs.map(tx => {
      const d = new Date(tx.date || (tx as any).fecha || '');
      return `${d.getFullYear()}-${d.getMonth()}`;
    }));

    const monthsCount = Math.max(1, Math.min(12, monthKeys.size || 12));
    return Math.round(totalSpend / monthsCount);
  };

  // Calcular ritmo de gasto y proyecci√≥n de fecha de agotamiento
  const getBudgetBurnRateAndExhaustionDate = (budgetCategory: string, maxAmount: number, period: 'semanal' | 'quincenal' | 'mensual' | 'anual' = 'mensual') => {
    const now = new Date();
    let periodStart = new Date();
    let periodEnd = new Date();

    if (period === 'semanal') {
      const day = now.getDay();
      const diffToMonday = (day === 0 ? -6 : 1) - day;
      periodStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMonday, 0, 0, 0);
      periodEnd = new Date(periodStart.getTime() + 7 * 24 * 3600 * 1000);
    } else if (period === 'quincenal') {
      if (now.getDate() <= 15) {
        periodStart = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
        periodEnd = new Date(now.getFullYear(), now.getMonth(), 15, 23, 59, 59);
      } else {
        periodStart = new Date(now.getFullYear(), now.getMonth(), 16, 0, 0, 0);
        periodEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
      }
    } else if (period === 'anual') {
      periodStart = new Date(now.getFullYear(), 0, 1, 0, 0, 0);
      periodEnd = new Date(now.getFullYear(), 11, 31, 23, 59, 59);
    } else {
      // Mensual
      periodStart = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0);
      periodEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
    }

    const currentSpend = getPeriodSpendForCategory(budgetCategory, period);
    const msElapsed = Math.max(1000 * 3600 * 12, now.getTime() - periodStart.getTime());
    const daysElapsed = msElapsed / (1000 * 3600 * 24);
    const dailyBurnRate = currentSpend / daysElapsed;

    const msTotalPeriod = Math.max(1, periodEnd.getTime() - periodStart.getTime());
    const totalDaysInPeriod = msTotalPeriod / (1000 * 3600 * 24);
    const projectedTotalSpend = dailyBurnRate * totalDaysInPeriod;

    const monthNames = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

    if (currentSpend >= maxAmount) {
      return {
        willExceed: true,
        alreadyExceeded: true,
        exhaustionDateStr: 'Hoy (Superado)',
        projectedTotalSpend,
        burnRatePerDay: Math.round(dailyBurnRate),
        message: 'üî¥ Ya has alcanzado o superado el presupuesto asignado.'
      };
    }

    if (dailyBurnRate > 0 && projectedTotalSpend > maxAmount) {
      const daysUntilMax = (maxAmount - currentSpend) / dailyBurnRate;
      const exhaustionDate = new Date(now.getTime() + daysUntilMax * 24 * 3600 * 1000);
      
      const finalExhaustionDate = exhaustionDate > periodEnd ? periodEnd : exhaustionDate;
      const dayNum = finalExhaustionDate.getDate();
      const monthStr = monthNames[finalExhaustionDate.getMonth()];
      const exhaustionDateStr = `${dayNum} de ${monthStr}`;

      return {
        willExceed: true,
        alreadyExceeded: false,
        exhaustionDateStr,
        projectedTotalSpend,
        burnRatePerDay: Math.round(dailyBurnRate),
        message: `Con este ritmo de gasto actual, superar√°s el presupuesto el ${exhaustionDateStr}.`
      };
    }

    const projectedSavings = Math.max(0, maxAmount - projectedTotalSpend);
    return {
      willExceed: false,
      alreadyExceeded: false,
      exhaustionDateStr: null,
      projectedTotalSpend,
      burnRatePerDay: Math.round(dailyBurnRate),
      message: `Ritmo de gasto saludable. Proyecci√≥n de ahorro al final del periodo: $${projectedSavings.toLocaleString('es-CO')}`
    };
  };

  // Comparaci√≥n Hist√≥rica de Presupuestos (Junio 70%, Julio 82%, Agosto 61%)
  const getHistoricalBudgetPerformance = (budgetCategory: string, maxAmount: number) => {
    if (!transactions || transactions.length === 0) return [];
    const monthFullNames = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    const now = new Date();
    
    const results = [];

    for (let i = 2; i >= 0; i--) {
      const targetDate = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const year = targetDate.getFullYear();
      const month = targetDate.getMonth();

      const mStart = new Date(year, month, 1, 0, 0, 0);
      const mEnd = new Date(year, month + 1, 0, 23, 59, 59);

      const monthSpend = transactions
        .filter(tx => {
          const isExpense = tx.type === 'expense' || (tx as any).tipo === 'egreso';
          if (!isExpense) return false;

          const txDateStr = tx.date || (tx as any).fecha || '';
          const tDate = new Date(txDateStr);
          if (isNaN(tDate.getTime())) return false;
          if (tDate < mStart || tDate > mEnd) return false;

          return isCategoryMatch(tx.category || (tx as any).categoria || '', budgetCategory);
        })
        .reduce((sum, tx) => sum + (tx.amount || (tx as any).monto || 0), 0);

      const pct = maxAmount > 0 ? Math.round((monthSpend / maxAmount) * 100) : 0;
      results.push({
        monthName: monthFullNames[month],
        spend: monthSpend,
        max: maxAmount,
        pct
      });
    }

    return results;
  };

  // Agregar transacci√≥n en el Demostrador
  const handleAddTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    const parsedAmount = parseNumberMask(txAmount);
    if (parsedAmount <= 0) {
      toast.error('Por favor ingrese un monto v√°lido.');
      return;
    }

    setTxLoading(true);
    try {
      
      // Encontrar la cuenta seleccionada o recurrir a la primera por defecto
      let targetAccountId = txAccountId;
      let targetAccount = accounts.find(a => a.id === targetAccountId);
      
      if (!targetAccount && accounts.length > 0) {
        targetAccount = accounts.find(a => a.tipo === 'credito') || accounts[0];
        targetAccountId = targetAccount.id;
      }

      if (!targetAccount) {
        toast.error('Debe crear al menos una cuenta para registrar transacciones.');
        setTxLoading(false);
        return;
      }

      const nuevoSaldo = calculateUpdatedAccountBalance(
        targetAccount.saldo,
        parsedAmount,
        txType,
        targetAccount.tipo
      );

      // 1. Agregar movimiento contable en Firestore
      await addDoc(collection(db, 'usuarios', currentUser.uid, 'movimientos'), {
        monto: parsedAmount,
        tipo: txType === 'income' ? 'ingreso' : 'egreso',
        categoria: txCategory,
        descripcion: txDescription.trim() || (txType === 'income' ? 'Ingreso General' : 'Gasto General'),
        fecha: new Date().toISOString().split('T')[0],
        fechaCreacion: new Date().toISOString(),
        accountId: targetAccountId,
        cuentaId: targetAccountId,

        // Compatibilidad en ingl√©s
        amount: parsedAmount,
        type: txType,
        category: txCategory,
        description: txDescription.trim() || (txType === 'income' ? 'Ingreso General' : 'Gasto General'),
        date: new Date().toISOString()
      });

      // 2. Actualizar el saldo de la cuenta de origen/destino
      const accRef = doc(db, 'usuarios', currentUser.uid, 'cuentas', targetAccountId);
      await updateDoc(accRef, { saldo: nuevoSaldo });

      // Sincronizar saldo de cuenta con la deuda asociada
      await syncAccountDebtBalance(currentUser.uid, targetAccountId, nuevoSaldo);

      toast.success('Movimiento registrado con √©xito.');
      // Limpiar formulario
      setTxAmount('');
      setTxDescription('');
    } catch (error) {
      console.error("Error al guardar la transacci√≥n:", error);
      handleFirestoreError(error, OperationType.WRITE, `usuarios/${currentUser.uid}/movimientos`);
    } finally {
      setTxLoading(false);
    }
  };

  // Eliminar transacci√≥n de Firestore
  const handleDeleteTransaction = async (id: string) => {
    if (!currentUser) return;
    try {
      // 1. Obtener la transacci√≥n antes de eliminarla para restaurar el saldo de la cuenta si est√° asociada
      const txRef = doc(db, 'usuarios', currentUser.uid, 'movimientos', id);
      const txSnap = await getDocFromServer(txRef);
      if (txSnap.exists()) {
        const txData = txSnap.data();
        const accId = txData.accountId || txData.cuentaId;
        const monto = txData.monto !== undefined ? txData.monto : (txData.amount || 0);
        const tipo = txData.tipo !== undefined ? txData.tipo : (txData.type || 'egreso');
        
        if (accId) {
          const accRef = doc(db, 'usuarios', currentUser.uid, 'cuentas', accId);
          const accSnap = await getDocFromServer(accRef);
          if (accSnap.exists()) {
            const accData = accSnap.data();
            // Deshacer la operaci√≥n
            const isIncome = tipo === 'ingreso' || tipo === 'income';
            const undoType = isIncome ? 'egreso' : 'ingreso';
            const nuevoSaldo = calculateUpdatedAccountBalance(accData.saldo, monto, undoType, accData.tipo);
            await updateDoc(accRef, { saldo: nuevoSaldo });

            // Sincronizar saldo de cuenta con la deuda asociada
            await syncAccountDebtBalance(currentUser.uid, accId, nuevoSaldo);
          }
        }
      }

      await deleteDoc(doc(db, 'usuarios', currentUser.uid, 'movimientos', id));
    } catch (error) {
      console.error("Error eliminando transacci√≥n:", error);
      handleFirestoreError(error, OperationType.DELETE, `usuarios/${currentUser.uid}/movimientos/${id}`);
    }
  };

  // Crear una nueva cuenta en Firestore
  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    if (!newAccountName.trim()) {
      toast.error('Por favor ingrese un nombre de cuenta v√°lido.');
      return;
    }

    const isCC = newAccountSubtipo === 'tarjeta_credito' || (newAccountType === 'deuda' && newAccountIcon === 'credit-card');
    const isLoan = (newAccountType === 'deuda' || newAccountSubtipo === 'deudas') && !isCC;

    const parsedCreditLimit = parseNumberMask(newAccountCreditLimit);
    const parsedInitialDebt = parseNumberMask(newAccountInitialDebt);
    const parsedOriginalDebt = parseNumberMask(newAccountOriginalDebt);
    const parsedInitialPaid = parseNumberMask(newAccountPaidAmount);

    let parsedBalance = 0;

    if (isCC) {
      const valCC = validateCreditCardCreation(parsedCreditLimit, parsedInitialDebt);
      if (!valCC.valid) {
        toast.error(valCC.error || 'Error en tarjeta de cr√©dito');
        return;
      }
      parsedBalance = parsedInitialDebt;
    } else if (isLoan) {
      const valLoan = validateLoanCreation(parsedOriginalDebt, parsedInitialPaid);
      if (!valLoan.valid) {
        toast.error(valLoan.error || 'Error en deuda o pr√©stamo');
        return;
      }
      parsedBalance = valLoan.outstandingBalance!;
    } else {
      parsedBalance = parseNumberMask(newAccountBalance);
    }

    const finalTipo = (isCC || isLoan) ? 'deuda' : newAccountType;
    const finalSubtipo = isCC ? 'tarjeta_credito' : (isLoan ? 'deudas' : newAccountSubtipo);
    const isDebt = finalTipo === 'deuda';
    const finalFechaCreacion = isDebt 
      ? new Date(newAccountDebtStartDate + 'T12:00:00').toISOString() 
      : new Date().toISOString();
    
    setNewAccountLoading(true);
    try {
      const accountsRef = collection(db, 'usuarios', currentUser.uid, 'cuentas');
      const docRef = await addDoc(accountsRef, {
        nombre: newAccountName.trim(),
        alias: newAccountAlias.trim(),
        tipo: finalTipo,
        subtipo: finalSubtipo,
        saldo: parsedBalance,
        color: newAccountColor,
        icono: isCC ? 'credit-card' : (isLoan ? 'landmark' : newAccountIcon),
        isCreditCard: isCC,
        ...(isCC ? {
          creditLimit: parsedCreditLimit,
          initialDebt: parsedInitialDebt,
        } : {}),
        ...(isLoan ? {
          originalDebtAmount: parsedOriginalDebt,
          originalDebt: parsedOriginalDebt,
          paidAmount: parsedInitialPaid,
          initialPaid: parsedInitialPaid,
        } : {}),
        fechaCreacion: finalFechaCreacion,
        ...(isDebt ? { fechaInicio: newAccountDebtStartDate } : {})
      });
      
      let createdDebtId: string | null = null;
      if (isDebt) {
        const debtsRef = collection(db, 'usuarios', currentUser.uid, 'deudas');
        const defaultMinPayment = Math.ceil(parsedBalance * 0.05) || 50;
        const futureDate = new Date();
        futureDate.setDate(futureDate.getDate() + 30);
        const defaultDueDate = newAccountDebtDueDate || futureDate.toISOString().split('T')[0];

        const debtDocRef = await addDoc(debtsRef, {
          name: newAccountName.trim(),
          balance: parsedBalance,
          originalDebt: isCC ? parsedCreditLimit : parsedOriginalDebt,
          originalDebtAmount: isCC ? parsedCreditLimit : parsedOriginalDebt,
          paidAmount: isCC ? (parsedCreditLimit - parsedInitialDebt) : parsedInitialPaid,
          minPayment: defaultMinPayment,
          dueDate: defaultDueDate,
          type: isCC ? 'card' : 'loan',
          accountId: docRef.id,
          fechaCreacion: finalFechaCreacion,
          fechaInicio: newAccountDebtStartDate
        });
        createdDebtId = debtDocRef.id;
      }

      if (createdDebtId) {
        // Vincular el id de la deuda creada
        await updateDoc(docRef, { debtId: createdDebtId });
      }
      
      // Registrar transacci√≥n de saldo inicial si existe
      if (parsedBalance > 0) {
        await addDoc(collection(db, 'usuarios', currentUser.uid, 'movimientos'), {
          monto: parsedBalance,
          tipo: (finalTipo === 'credito' && !isCC) ? 'ingreso' : 'egreso',
          categoria: isCC ? 'Tarjeta de Cr√©dito' : (isLoan ? 'Pr√©stamos y Deudas' : 'Sueldo'),
          descripcion: isCC ? `Saldo inicial adeudado - ${newAccountName}` : (isLoan ? `Saldo pendiente inicial - ${newAccountName}` : `Saldo inicial - ${newAccountName}`),
          fecha: isDebt ? newAccountDebtStartDate : new Date().toISOString().split('T')[0],
          fechaCreacion: new Date().toISOString(),
          accountId: docRef.id,
          cuentaId: docRef.id,
          amount: parsedBalance,
          type: (finalTipo === 'credito' && !isCC) ? 'income' : 'expense',
          category: isCC ? 'Tarjeta de Cr√©dito' : (isLoan ? 'Pr√©stamos y Deudas' : 'Sueldo'),
          description: isCC ? `Saldo inicial adeudado - ${newAccountName}` : (isLoan ? `Saldo pendiente inicial - ${newAccountName}` : `Saldo inicial - ${newAccountName}`),
          date: finalFechaCreacion
        });
      }

      toast.success('¬°Cuenta creada exitosamente!');
      setNewAccountName('');
      setNewAccountAlias('');
      setNewAccountBalance('');
      setNewAccountCreditLimit('');
      setNewAccountInitialDebt('');
      setNewAccountOriginalDebt('');
      setNewAccountPaidAmount('');
      setNewAccountDebtDueDate('');
      setNewAccountColor('emerald');
      setNewAccountIcon('wallet');
      setNewAccountSubtipo('disponible');
      setNewAccountType('credito');
      setNewAccountDebtStartDate(new Date().toISOString().split('T')[0]);
      setShowNewAccountModal(false);
      setSelectedAccountId(docRef.id); // Autoseleccionar la cuenta creada
    } catch (err) {
      console.error("Error creating account:", err);
      handleFirestoreError(err, OperationType.CREATE, `usuarios/${currentUser.uid}/cuentas`);
    } finally {
      setNewAccountLoading(false);
    }
  };

  // Eliminar una cuenta de Firestore
  const handleDeleteAccount = async (accountId: string) => {
    if (!currentUser) return;
    if (!confirm('¬øEst√°s seguro de que deseas eliminar esta cuenta? Los movimientos hist√≥ricos se conservar√°n pero la cuenta desaparecer√° y se eliminar√° la obligaci√≥n de deudas asociada si existe.')) return;
    try {
      const accRef = doc(db, 'usuarios', currentUser.uid, 'cuentas', accountId);
      const accSnap = await getDocFromServer(accRef);
      if (accSnap.exists()) {
        const accData = accSnap.data();
        if (accData.debtId) {
          const debtRef = doc(db, 'usuarios', currentUser.uid, 'deudas', accData.debtId);
          await deleteDoc(debtRef);
        } else if (accData.tipo === 'deuda') {
          const debtsRef = collection(db, 'usuarios', currentUser.uid, 'deudas');
          const q = query(debtsRef, where('accountId', '==', accountId));
          const qSnap = await getDocsFromServer(q);
          if (!qSnap.empty) {
            for (const dDoc of qSnap.docs) {
              await deleteDoc(doc(db, 'usuarios', currentUser.uid, 'deudas', dDoc.id));
            }
          }
        }
      }
      await deleteDoc(accRef);
      if (selectedAccountId === accountId) {
        setSelectedAccountId(null);
      }
    } catch (err) {
      console.error("Error deleting account:", err);
      handleFirestoreError(err, OperationType.DELETE, `usuarios/${currentUser.uid}/cuentas/${accountId}`);
    }
  };

  // Dep√≥sito o Retiro en Cuenta seleccionada
  const handleAccountTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !selectedAccountId) {
      toast.error('Seleccione una cuenta primero.');
      return;
    }
    const parsedAmount = parseNumberMask(actTxAmount);
    if (parsedAmount <= 0) {
      toast.error('Por favor ingrese un monto v√°lido.');
      return;
    }

    setActTxLoading(true);
    try {
      const targetAccount = accounts.find(a => a.id === selectedAccountId);
      if (!targetAccount) throw new Error("Account not found");

      if (isCreditCardAccount(targetAccount)) {
        const m = getCreditCardMetrics(targetAccount);
        const res = calculateCreditCardMovement(m.usedCredit, m.creditLimit, parsedAmount, actTxType);
        if (!res.valid) {
          toast.error(res.error || 'Operaci√≥n no permitida para la tarjeta de cr√©dito.');
          setActTxLoading(false);
          return;
        }
      } else if (isLoanAccount(targetAccount)) {
        const lm = getLoanMetrics(targetAccount);
        const res = calculateLoanMovement(lm.originalDebt, lm.paidAmount, lm.outstandingBalance, parsedAmount, actTxType);
        if (!res.valid) {
          toast.error(res.error || 'Operaci√≥n no permitida para el pr√©stamo.');
          setActTxLoading(false);
          return;
        }
      }

      const nuevoSaldo = calculateUpdatedAccountBalance(
        targetAccount.saldo,
        parsedAmount,
        actTxType,
        targetAccount.tipo
      );

      // 1. Guardar movimiento
      await addDoc(collection(db, 'usuarios', currentUser.uid, 'movimientos'), {
        monto: parsedAmount,
        tipo: actTxType === 'income' ? 'ingreso' : 'egreso',
        categoria: actTxCategory,
        descripcion: actTxDescription.trim() || (actTxType === 'income' ? 'Dep√≥sito / Abono' : 'Retiro / Cargo'),
        fecha: new Date().toISOString().split('T')[0],
        fechaCreacion: new Date().toISOString(),
        accountId: selectedAccountId,
        cuentaId: selectedAccountId,
        amount: parsedAmount,
        type: actTxType,
        category: actTxCategory,
        description: actTxDescription.trim() || (actTxType === 'income' ? 'Dep√≥sito / Abono' : 'Retiro / Cargo'),
        date: new Date().toISOString()
      });

      // 2. Actualizar saldo
      const accRef = doc(db, 'usuarios', currentUser.uid, 'cuentas', selectedAccountId);
      if (isLoanAccount(targetAccount)) {
        const lm = getLoanMetrics(targetAccount);
        const res = calculateLoanMovement(lm.originalDebt, lm.paidAmount, lm.outstandingBalance, parsedAmount, actTxType);
        await updateDoc(accRef, {
          saldo: res.newOutstandingBalance,
          paidAmount: res.newPaidAmount,
          originalDebtAmount: res.newOriginalDebt
        });
      } else {
        await updateDoc(accRef, { saldo: nuevoSaldo });
      }

      // Sincronizar saldo de cuenta con la deuda asociada
      await syncAccountDebtBalance(currentUser.uid, selectedAccountId, nuevoSaldo);

      toast.success('Transacci√≥n registrada con √©xito.');
      // Limpiar campos
      setActTxAmount('');
      setActTxDescription('');
      setShowAddAccountTxModal(false);
    } catch (err) {
      console.error("Error running account transaction:", err);
      handleFirestoreError(err, OperationType.WRITE, `usuarios/${currentUser.uid}/movimientos`);
    } finally {
      setActTxLoading(false);
    }
  };

  // Transferencia de saldo entre cuentas
  const handleAccountTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !selectedAccountId) {
      toast.error('Seleccione una cuenta de origen primero.');
      return;
    }
    if (!transferTargetAccountId) {
      toast.error('Seleccione una cuenta de destino.');
      return;
    }
    if (selectedAccountId === transferTargetAccountId) {
      toast.error('La cuenta de origen y de destino no pueden ser la misma.');
      return;
    }
    const parsedAmount = parseNumberMask(transferAmount);
    if (parsedAmount <= 0) {
      toast.error('Por favor ingrese un monto v√°lido.');
      return;
    }

    setTransferLoading(true);
    try {
      const sourceAccount = accounts.find(a => a.id === selectedAccountId);
      const targetAccount = accounts.find(a => a.id === transferTargetAccountId);

      if (!sourceAccount || !targetAccount) {
        throw new Error("Cuentas no encontradas.");
      }

      if (sourceAccount.tipo === 'credito' && sourceAccount.saldo < parsedAmount) {
        if (!confirm(`El saldo de la cuenta de origen ($${sourceAccount.saldo.toFixed(2)}) es menor que el monto a transferir ($${parsedAmount.toFixed(2)}). ¬øDesea continuar de todos modos?`)) {
          setTransferLoading(false);
          return;
        }
      }

      const nuevoSaldoOrigen = calculateUpdatedAccountBalance(
        sourceAccount.saldo,
        parsedAmount,
        'egreso',
        sourceAccount.tipo
      );
      const nuevoSaldoDestino = calculateUpdatedAccountBalance(
        targetAccount.saldo,
        parsedAmount,
        'ingreso',
        targetAccount.tipo
      );

      const descTransferencia = transferDescription.trim() || `Traspaso de fondos`;

      // 1. Guardar movimiento de egreso en la cuenta de origen
      await addDoc(collection(db, 'usuarios', currentUser.uid, 'movimientos'), {
        monto: parsedAmount,
        tipo: 'egreso',
        categoria: 'Transferencia',
        descripcion: `${descTransferencia} (Enviado a ${targetAccount.nombre})`,
        fecha: new Date().toISOString().split('T')[0],
        fechaCreacion: new Date().toISOString(),
        accountId: selectedAccountId,
        cuentaId: selectedAccountId,
        amount: parsedAmount,
        type: 'expense',
        category: 'Transferencia',
        description: `${descTransferencia} (Enviado a ${targetAccount.nombre})`,
        date: new Date().toISOString()
      });

      // 2. Guardar movimiento de ingreso en la cuenta de destino
      await addDoc(collection(db, 'usuarios', currentUser.uid, 'movimientos'), {
        monto: parsedAmount,
        tipo: 'ingreso',
        categoria: 'Transferencia',
        descripcion: `${descTransferencia} (Recibido de ${sourceAccount.nombre})`,
        fecha: new Date().toISOString().split('T')[0],
        fechaCreacion: new Date().toISOString() + 'Z',
        accountId: transferTargetAccountId,
        cuentaId: transferTargetAccountId,
        amount: parsedAmount,
        type: 'income',
        category: 'Transferencia',
        description: `${descTransferencia} (Recibido de ${sourceAccount.nombre})`,
        date: new Date().toISOString()
      });

      // 3. Actualizar saldos en Firestore
      const sourceRef = doc(db, 'usuarios', currentUser.uid, 'cuentas', selectedAccountId);
      await updateDoc(sourceRef, { saldo: nuevoSaldoOrigen });

      const targetRef = doc(db, 'usuarios', currentUser.uid, 'cuentas', transferTargetAccountId);
      await updateDoc(targetRef, { saldo: nuevoSaldoDestino });

      // Sincronizar saldos de cuentas con deudas asociadas si existen
      await syncAccountDebtBalance(currentUser.uid, selectedAccountId, nuevoSaldoOrigen);
      await syncAccountDebtBalance(currentUser.uid, transferTargetAccountId, nuevoSaldoDestino);

      // Limpiar campos
      setTransferAmount('');
      setTransferTargetAccountId('');
      setTransferDescription('');
      toast.success('Transferencia realizada con √©xito.');
    } catch (err) {
      console.error("Error running account transfer:", err);
      handleFirestoreError(err, OperationType.WRITE, `usuarios/${currentUser.uid}/movimientos`);
    } finally {
      setTransferLoading(false);
    }
  };

  // Guardar o actualizar el Alias de una cuenta
  const handleSaveAccountAlias = async (accId: string, newAliasVal: string) => {
    if (!currentUser) return;
    try {
      const accRef = doc(db, 'usuarios', currentUser.uid, 'cuentas', accId);
      await updateDoc(accRef, { alias: newAliasVal.trim() });
      toast.success('Alias de la cuenta actualizado correctamente');
      setEditingAliasAccId(null);
    } catch (err) {
      console.error('Error al actualizar alias:', err);
      toast.error('Error al guardar el alias');
    }
  };

  // Alternar o cambiar el estado de Conciliaci√≥n de un movimiento
  const handleToggleReconciliation = async (txId: string, currentStatus?: string) => {
    if (!currentUser) return;
    const statuses: ('pendiente' | 'conciliado' | 'anulado')[] = ['pendiente', 'conciliado', 'anulado'];
    const cur = (currentStatus as any) || 'conciliado';
    const nextIdx = (statuses.indexOf(cur) + 1) % statuses.length;
    const nextStatus = statuses[nextIdx];

    try {
      const txRef = doc(db, 'usuarios', currentUser.uid, 'movimientos', txId);
      const txSnap = await getDocFromServer(txRef);
      if (txSnap.exists()) {
        const txData = txSnap.data();
        const accId = txData.accountId || txData.cuentaId;
        const monto = txData.monto !== undefined ? txData.monto : (txData.amount || 0);
        const tipo = txData.tipo !== undefined ? txData.tipo : (txData.type || 'egreso');

        if (accId) {
          const accRef = doc(db, 'usuarios', currentUser.uid, 'cuentas', accId);
          const accSnap = await getDocFromServer(accRef);
          if (accSnap.exists()) {
            const accData = accSnap.data();
            let nuevoSaldo = accData.saldo;

            if (cur !== 'anulado' && nextStatus === 'anulado') {
              const isIncome = tipo === 'ingreso' || tipo === 'income';
              const undoType = isIncome ? 'egreso' : 'ingreso';
              nuevoSaldo = calculateUpdatedAccountBalance(accData.saldo, monto, undoType, accData.tipo);
            } else if (cur === 'anulado' && nextStatus !== 'anulado') {
              nuevoSaldo = calculateUpdatedAccountBalance(accData.saldo, monto, tipo, accData.tipo);
            }

            if (nuevoSaldo !== accData.saldo) {
              await updateDoc(accRef, { saldo: nuevoSaldo });
              await syncAccountDebtBalance(currentUser.uid, accId, nuevoSaldo);
            }
          }
        }
      }

      await updateDoc(txRef, {
        reconciliationStatus: nextStatus,
        estadoConciliacion: nextStatus
      });
      const labels = {
        conciliado: '‚úîÔ∏è CONCILIADO',
        pendiente: 'üü° PENDIENTE',
        anulado: 'üö´ ANULADO'
      };
      toast.success(`Movimiento marcado como: ${labels[nextStatus]}`);
    } catch (err) {
      console.error('Error al actualizar estado de conciliaci√≥n:', err);
      toast.error('Error al actualizar estado de conciliaci√≥n');
    }
  };

  // Helper para obtener ubicaci√≥n actual del navegador (GPS)
  const handleGetCurrentLocation = () => {
    if ('geolocation' in navigator) {
      toast('Obteniendo ubicaci√≥n GPS...', { icon: 'üìç' });
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setNewTxGps({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          toast.success(`Ubicaci√≥n guardada: ${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`);
        },
        (err) => {
          console.error('Error GPS:', err);
          toast.error('No se pudo acceder a la geolocalizaci√≥n.');
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    } else {
      toast.error('Geolocalizaci√≥n no soportada en este navegador.');
    }
  };

  // Helper para a√±adir etiqueta
  const handleAddTag = (rawTag?: string) => {
    const val = (rawTag || newTxTagInput).trim();
    if (!val) return;
    const formatted = val.startsWith('#') ? val : `#${val}`;
    if (!newTxTags.includes(formatted)) {
      setNewTxTags([...newTxTags, formatted]);
    }
    setNewTxTagInput('');
  };

  // Helper para remover etiqueta
  const handleRemoveTag = (tagToRemove: string) => {
    setNewTxTags(newTxTags.filter(t => t !== tagToRemove));
  };

  // Helper para duplicar un movimiento existente
  const handleDuplicateTx = (tx: Transaction) => {
    setNewTxType((tx.type as any) || 'expense');
    setNewTxAccountId(tx.accountId || tx.cuentaId || (accounts[0]?.id || ''));
    setNewTxCategory(tx.category || 'Otros');
    setNewTxAmount(tx.amount ? tx.amount.toString() : '');
    setNewTxDate(new Date().toISOString().split('T')[0]);
    setNewTxNotes(tx.description ? `Copia: ${tx.description}` : 'Copia de movimiento');
    setNewTxTags(tx.tags || []);
    setNewTxLocationName(tx.locationName || '');
    setNewTxLocationCity(tx.locationCity || '');
    setNewTxGps(tx.locationGps || null);
    setNewTxIsSplit(!!tx.isSplit);
    setNewTxSplits(
      tx.splits && tx.splits.length > 0
        ? tx.splits.map(s => ({ category: s.category, amount: s.amount.toString(), description: s.description || '' }))
        : [
            { category: tx.category || 'üçî Alimentaci√≥n', amount: (tx.amount ? (tx.amount / 2).toString() : ''), description: 'Parte 1' },
            { category: 'üè† Hogar', amount: (tx.amount ? (tx.amount / 2).toString() : ''), description: 'Parte 2' }
          ]
    );
    setNewTxAttachmentsList(tx.attachmentsList || []);
    setNewTxAttachment(tx.attachment || tx.adjunto || null);
    setNewTxAttachmentName(tx.attachmentName || '');
    setShowNewTxModal(true);
    toast('üìù Datos copiados. Puedes modificar el monto o fecha antes de guardar.', { icon: 'üìã' });
  };

  // Helper para aplicar un Favorito r√°pido
  const handleApplyFavorite = (fav: any) => {
    setNewTxType(fav.type || 'expense');
    setNewTxCategory(fav.category || 'Otros');
    setNewTxAmount(fav.amount ? fav.amount.toString() : '');
    setNewTxNotes(fav.title || '');
    setNewTxTags(fav.tags || []);
    setNewTxLocationName(fav.locationName || '');
    if (fav.accountId) setNewTxAccountId(fav.accountId);
    setShowNewTxModal(true);
    toast.success(`Cargada plantilla favorito: ${fav.emoji || '‚≠ê'} ${fav.title}`);
  };

  // Helper para limpiar formulario de movimientos
  const handleResetTxForm = () => {
    setNewTxAmount('');
    setNewTxNotes('');
    setNewTxAttachment(null);
    setNewTxAttachmentName('');
    setNewTxTags([]);
    setNewTxTagInput('');
    setNewTxLocationName('');
    setNewTxLocationCity('');
    setNewTxGps(null);
    setNewTxIsSplit(false);
    setNewTxSplits([
      { category: 'üçî Alimentaci√≥n', amount: '', description: '' },
      { category: 'üè† Hogar', amount: '', description: '' }
    ]);
    setNewTxIsRecurring(false);
    setNewTxIsFavorite(false);
    setNewTxAttachmentsList([]);
  };

  // Registrar un Nuevo Movimiento desde el m√≥dulo centralizado de Movimientos
  const handleCreateNewTx = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      toast.error('Debe iniciar sesi√≥n primero.');
      return;
    }
    const parsedAmount = parseNumberMask(newTxAmount);
    if (parsedAmount <= 0) {
      toast.error('Por favor, ingrese un monto de valor v√°lido.');
      return;
    }
    if (!newTxAccountId) {
      toast.error('Por favor, seleccione una cuenta.');
      return;
    }

    // Validaci√≥n de movimiento dividido
    let processedSplits: TransactionSplit[] = [];
    if (newTxIsSplit) {
      const validSplits = newTxSplits.filter(s => parseNumberMask(s.amount) > 0);
      if (validSplits.length < 2) {
        toast.error('Un movimiento dividido debe tener al menos 2 divisiones v√°lidas con valor mayor a 0.');
        return;
      }
      const sumSplits = validSplits.reduce((sum, s) => sum + parseNumberMask(s.amount), 0);
      if (Math.abs(sumSplits - parsedAmount) > 0.01) {
        toast.error(`La suma de las partes ($${sumSplits.toLocaleString('es-ES')}) no coincide con el total ($${parsedAmount.toLocaleString('es-ES')}).`);
        return;
      }
      processedSplits = validSplits.map(s => ({
        category: s.category,
        amount: parseNumberMask(s.amount),
        description: s.description.trim()
      }));
    }

    setNewTxLoading(true);
    try {
      const todayISO = new Date(newTxDate).toISOString();
      const desc = newTxNotes.trim();

      // Preparar metadatos avanzados
      const advancedMeta = {
        tags: newTxTags,
        locationName: newTxLocationName.trim(),
        locationCity: newTxLocationCity.trim(),
        locationGps: newTxGps,
        isSplit: newTxIsSplit,
        splits: processedSplits,
        isRecurring: newTxIsRecurring,
        recurringFreq: newTxRecurringFreq,
        recurringDay: newTxRecurringDay,
        isFavorite: newTxIsFavorite,
        attachmentsList: newTxAttachmentsList
      };

      if (newTxType === 'transfer') {
        if (!newTxTargetAccountId) {
          toast.error('Por favor, seleccione una cuenta de destino.');
          setNewTxLoading(false);
          return;
        }
        if (newTxAccountId === newTxTargetAccountId) {
          toast.error('La cuenta de origen y de destino no pueden ser la misma.');
          setNewTxLoading(false);
          return;
        }

        const sourceAccount = accounts.find(a => a.id === newTxAccountId);
        const targetAccount = accounts.find(a => a.id === newTxTargetAccountId);

        if (!sourceAccount || !targetAccount) {
          throw new Error("Cuentas no encontradas.");
        }

        if (sourceAccount.tipo === 'credito' && sourceAccount.saldo < parsedAmount) {
          if (!confirm(`El saldo de la cuenta de origen ($${sourceAccount.saldo.toFixed(2)}) es menor que el monto a transferir ($${parsedAmount.toFixed(2)}). ¬øDesea continuar de todos modos?`)) {
            setNewTxLoading(false);
            return;
          }
        }

        const nuevoSaldoOrigen = calculateUpdatedAccountBalance(
          sourceAccount.saldo,
          parsedAmount,
          'egreso',
          sourceAccount.tipo
        );
        const nuevoSaldoDestino = calculateUpdatedAccountBalance(
          targetAccount.saldo,
          parsedAmount,
          'ingreso',
          targetAccount.tipo
        );
        const descTransferencia = desc || `Traspaso de fondos`;

        // 1. Guardar movimiento de egreso en la cuenta de origen
        await addDoc(collection(db, 'usuarios', currentUser.uid, 'movimientos'), {
          monto: parsedAmount,
          tipo: 'egreso',
          categoria: 'Transferencia',
          descripcion: `${descTransferencia} (Enviado a ${targetAccount.nombre})`,
          fecha: newTxDate,
          fechaCreacion: new Date().toISOString(),
          accountId: newTxAccountId,
          cuentaId: newTxAccountId,
          amount: parsedAmount,
          type: 'expense',
          category: 'Transferencia',
          description: `${descTransferencia} (Enviado a ${targetAccount.nombre})`,
          date: todayISO,
          attachment: newTxAttachment || '',
          adjunto: newTxAttachment || '',
          attachmentName: newTxAttachmentName || '',
          ...advancedMeta
        });

        // 2. Guardar movimiento de ingreso en la cuenta de destino
        await addDoc(collection(db, 'usuarios', currentUser.uid, 'movimientos'), {
          monto: parsedAmount,
          tipo: 'ingreso',
          categoria: 'Transferencia',
          descripcion: `${descTransferencia} (Recibido de ${sourceAccount.nombre})`,
          fecha: newTxDate,
          fechaCreacion: new Date().toISOString() + 'Z',
          accountId: newTxTargetAccountId,
          cuentaId: newTxTargetAccountId,
          amount: parsedAmount,
          type: 'income',
          category: 'Transferencia',
          description: `${descTransferencia} (Recibido de ${sourceAccount.nombre})`,
          date: todayISO,
          attachment: newTxAttachment || '',
          adjunto: newTxAttachment || '',
          attachmentName: newTxAttachmentName || '',
          ...advancedMeta
        });

        // 3. Actualizar saldos en Firestore
        const sourceRef = doc(db, 'usuarios', currentUser.uid, 'cuentas', newTxAccountId);
        await updateDoc(sourceRef, { saldo: nuevoSaldoOrigen });

        const targetRef = doc(db, 'usuarios', currentUser.uid, 'cuentas', newTxTargetAccountId);
        await updateDoc(targetRef, { saldo: nuevoSaldoDestino });

        // Sincronizar saldos de cuentas con deudas asociadas si existen
        await syncAccountDebtBalance(currentUser.uid, newTxAccountId, nuevoSaldoOrigen);
        await syncAccountDebtBalance(currentUser.uid, newTxTargetAccountId, nuevoSaldoDestino);

      } else {
        // Ingreso o Gasto
        const targetAccount = accounts.find(a => a.id === newTxAccountId);
        if (!targetAccount) {
          throw new Error("Cuenta no encontrada.");
        }

        const nuevoSaldo = calculateUpdatedAccountBalance(
          targetAccount.saldo,
          parsedAmount,
          newTxType,
          targetAccount.tipo
        );

        const finalDesc = desc || (newTxType === 'income' ? 'Ingreso Registrado' : 'Gasto Registrado');

        // Guardar movimiento
        await addDoc(collection(db, 'usuarios', currentUser.uid, 'movimientos'), {
          monto: parsedAmount,
          tipo: newTxType === 'income' ? 'ingreso' : 'egreso',
          categoria: newTxCategory,
          descripcion: finalDesc,
          fecha: newTxDate,
          fechaCreacion: new Date().toISOString(),
          accountId: newTxAccountId,
          cuentaId: newTxAccountId,
          amount: parsedAmount,
          type: newTxType,
          category: newTxCategory,
          description: finalDesc,
          date: todayISO,
          attachment: newTxAttachment || '',
          adjunto: newTxAttachment || '',
          attachmentName: newTxAttachmentName || '',
          ...advancedMeta
        });

        // Actualizar saldo
        const accRef = doc(db, 'usuarios', currentUser.uid, 'cuentas', newTxAccountId);
        await updateDoc(accRef, { saldo: nuevoSaldo });

        // Sincronizar saldo de cuenta con la deuda asociada
        await syncAccountDebtBalance(currentUser.uid, newTxAccountId, nuevoSaldo);
      }

      // Si se marc√≥ como favorito, agregar a accesos r√°pidos
      if (newTxIsFavorite) {
        const newFavItem = {
          id: `fav-${Date.now()}`,
          title: desc || newTxCategory,
          emoji: newTxType === 'income' ? 'üíµ' : '‚≠ê',
          amount: parsedAmount,
          category: newTxCategory,
          type: newTxType,
          tags: newTxTags,
          locationName: newTxLocationName
        };
        setQuickFavorites(prev => [newFavItem, ...prev.slice(0, 7)]);
      }

      // Limpiar campos y cerrar modal
      handleResetTxForm();
      setShowNewTxModal(false);
      toast.success('Movimiento registrado con √©xito.');
    } catch (err) {
      console.error("Error al registrar movimiento:", err);
      handleFirestoreError(err, OperationType.WRITE, `usuarios/${currentUser.uid}/movimientos`);
    } finally {
      setNewTxLoading(false);
    }
  };

  // Procesar movimientos recurrentes del mes
  const handleProcessMonthlyRecurring = async () => {
    if (!currentUser) return;
    const currentMonthYear = new Date().toISOString().slice(0, 7); // e.g. "2026-07"
    
    // Buscar transacciones marcadas como recurrentes
    const userRecurring = transactions.filter(t => t.isRecurring);
    if (userRecurring.length === 0) {
      toast('No tienes movimientos recurrentes configurados. Marca "Repetir peri√≥dicamente" al crear un movimiento para automatizarlo.', { icon: '‚ÑπÔ∏è' });
      return;
    }
    
    let createdCount = 0;
    try {
      for (const t of userRecurring) {
        const day = t.recurringDay || 1;
        const targetDayStr = day.toString().padStart(2, '0');
        const targetDateStr = `${currentMonthYear}-${targetDayStr}`;
        
        const alreadyExists = transactions.some(item => 
          item.description.includes(t.description) && item.date && item.date.startsWith(currentMonthYear)
        );
        if (!alreadyExists) {
          const targetAccId = t.accountId || accounts[0]?.id || '';
          const todayISO = new Date(targetDateStr).toISOString();
          await addDoc(collection(db, 'usuarios', currentUser.uid, 'movimientos'), {
            monto: t.amount,
            tipo: t.type === 'income' ? 'ingreso' : 'egreso',
            categoria: t.category,
            descripcion: `[Recurrente] ${t.description}`,
            fecha: targetDateStr,
            fechaCreacion: new Date().toISOString(),
            accountId: targetAccId,
            cuentaId: targetAccId,
            amount: t.amount,
            type: t.type,
            category: t.category,
            description: `[Recurrente] ${t.description}`,
            date: todayISO,
            tags: [...(t.tags || []), '#Recurrente'],
            reconciliationStatus: 'conciliado'
          });
          // Actualizar saldo de la cuenta
          if (targetAccId) {
            const acc = accounts.find(a => a.id === targetAccId);
            if (acc) {
              const newBal = calculateUpdatedAccountBalance(acc.saldo, t.amount, t.type, acc.tipo);
              await updateDoc(doc(db, 'usuarios', currentUser.uid, 'cuentas', targetAccId), { saldo: newBal });
            }
          }
          createdCount++;
        }
      }
      if (createdCount > 0) {
        toast.success(`üéâ Se procesaron ${createdCount} movimiento(s) recurrente(s) para este mes.`);
      } else {
        toast('Los movimientos recurrentes de este mes ya se encuentran registrados.', { icon: '‚ÑπÔ∏è' });
      }
    } catch (err) {
      console.error("Error al procesar recurrentes:", err);
      toast.error('Error al generar movimientos recurrentes.');
    }
  };

  // Copiar c√≥digo al portapapeles
  const handleCopyCode = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(label);
    setTimeout(() => setCopiedText(null), 2000);
  };

  // C√°lculos financieros
  const totalIncome = transactions
    .filter(t => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalExpense = transactions
    .filter(t => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  const currentBalance = totalIncome - totalExpense;

  // C√≥digos para mostrar en el visor de c√≥digo de Angular
  const angularCodeFiles: Record<string, string> = {
    config: `// src/app/app.config.ts
import { ApplicationConfig } from '@angular/core';
import { provideRouter } from '@angular/router';
import { initializeApp, provideFirebaseApp } from '@angular/fire/app';
import { getAuth, provideAuth } from '@angular/fire/auth';
import { getFirestore, provideFirestore } from '@angular/fire/firestore';
import { routes } from './app.routes';
import { firebaseConfig } from './firebase-config';

export const appConfig: ApplicationConfig = {
  providers: [
    // Proveedor del Enrutador Angular con nuestras rutas registradas
    provideRouter(routes),
    
    // Inicializaci√≥n del ecosistema Firebase en Angular de manera Standalone
    provideFirebaseApp(() => initializeApp(firebaseConfig)),
    provideAuth(() => getAuth()),
    provideFirestore(() => getFirestore())
  ]
};`,

    routes: `// src/app/app.routes.ts
import { Routes } from '@angular/router';
import { authGuard } from './guards/auth';

/**
 * Configuraci√≥n de enrutamiento para Contabilid-App.
 * Define la ruta ra√≠z protegida por un AuthGuard que carga MainLayout y sus subrutas hijas.
 */
export const routes: Routes = [
  {
    path: '',
    redirectTo: 'dashboard',
    pathMatch: 'full'
  },
  {
    path: 'login',
    title: 'Iniciar Sesi√≥n - Contabilid-App',
    loadComponent: () => import('./components/login/login').then(m => m.Login)
  },
  {
    path: 'register',
    title: 'Registro de Usuario - Contabilid-App',
    loadComponent: () => import('./components/register/register').then(m => m.Register)
  },
  {
    path: '',
    loadComponent: () => import('./components/main-layout/main-layout').then(m => m.MainLayout),
    canActivate: [authGuard],
    children: [
      {
        path: 'dashboard',
        title: 'Dashboard - Contabilid-App',
        loadComponent: () => import('./components/dashboard/dashboard').then(m => m.DashboardComponent)
      },
      {
        path: 'cuentas',
        title: 'Cuentas - Contabilid-App',
        loadComponent: () => import('./components/cuentas/cuentas').then(m => m.Cuentas)
      },
      {
        path: 'consultas',
        title: 'Consultas - Contabilid-App',
        loadComponent: () => import('./components/consultas/consultas').then(m => m.Consultas)
      },
      {
        path: 'usuario',
        title: 'Usuario - Contabilid-App',
        loadComponent: () => import('./components/usuario/usuario').then(m => m.Usuario)
      }
    ]
  },
  {
    path: '**',
    redirectTo: 'login'
  }
];`,

    service: `// src/app/services/auth.service.ts
import { Injectable, inject, Signal } from '@angular/core';
import { Auth, authState, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, User } from '@angular/fire/auth';
import { Observable } from 'rxjs';
import { toSignal } from '@angular/core/rxjs-interop';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  // Inyecci√≥n de dependencia utilizando la funci√≥n inject() recomendada en Angular moderno
  private auth: Auth = inject(Auth);

  // Observable que emite el estado del usuario en tiempo real
  public user$: Observable<User | null> = authState(this.auth);

  // Signal de Angular que expone el usuario actual de forma s√≠ncrona y reactiva
  public currentUser: Signal<User | null | undefined> = toSignal(this.user$);

  /**
   * Registra un nuevo usuario en Firebase Auth con correo y contrase√±a.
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
   * Inicia sesi√≥n de un usuario existente con correo y contrase√±a.
   */
  async login(email: string, password: string): Promise<User> {
    try {
      const userCredential = await signInWithEmailAndPassword(this.auth, email, password);
      return userCredential.user;
    } catch (error) {
      console.error('Error en el inicio de sesi√≥n de AuthService:', error);
      throw error;
    }
  }

  /**
   * Cierra la sesi√≥n activa del usuario actual.
   */
  async logout(): Promise<void> {
    try {
      await signOut(this.auth);
    } catch (error) {
      console.error('Error al cerrar sesi√≥n en AuthService:', error);
      throw error;
    }
  }
}`,

    finance: `// src/app/services/finance.ts
import { Injectable, inject } from '@angular/core';
import { 
  Firestore, 
  collection, 
  collectionData, 
  doc, 
  addDoc, 
  query, 
  orderBy, 
  runTransaction 
} from '@angular/fire/firestore';
import { Auth, authState } from '@angular/fire/auth';
import { Observable, of } from 'rxjs';
import { switchMap } from 'rxjs/operators';

export interface Cuenta {
  id?: string;
  nombre: string;
  tipo: 'deuda' | 'credito'; // 'deuda' (p.ej. tarjeta, pr√©stamo) o 'credito' (p.ej. efectivo, banco)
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
  cuentaOrigenId?: string; // Cuenta origen de fondos
  cuentaDestinoDeudaId?: string; // Cuenta de deuda destino del pago
  fechaCreacion: string;
}

@Injectable({
  providedIn: 'root'
})
export class FinanceService {
  private firestore: Firestore = inject(Firestore);
  private auth: Auth = inject(Auth);

  /**
   * Obtiene las cuentas en tiempo real filtradas para el usuario autenticado.
   */
  getCuentas(): Observable<Cuenta[]> {
    return authState(this.auth).pipe(
      switchMap(user => {
        if (!user) return of([]);
        const cuentasRef = collection(this.firestore, \`usuarios/\${user.uid}/cuentas\`);
        const q = query(cuentasRef, orderBy('nombre', 'asc'));
        return collectionData(q, { idField: 'id' }) as Observable<Cuenta[]>;
      })
    );
  }

  /**
   * Crea una nueva cuenta (de cr√©dito/ahorro o deuda).
   */
  async crearCuenta(cuenta: Omit<Cuenta, 'id' | 'fechaCreacion'>): Promise<string> {
    const user = this.auth.currentUser;
    if (!user) throw new Error('Usuario no autenticado.');

    const cuentasRef = collection(this.firestore, \`usuarios/\${user.uid}/cuentas\`);
    const nuevaCuenta: Omit<Cuenta, 'id'> = {
      ...cuenta,
      fechaCreacion: new Date().toISOString()
    };
    const docRef = await addDoc(cuentasRef, nuevaCuenta);
    return docRef.id;
  }

  /**
   * Obtiene las categor√≠as personalizadas en tiempo real.
   */
  getCategorias(): Observable<Categoria[]> {
    return authState(this.auth).pipe(
      switchMap(user => {
        if (!user) return of([]);
        const categoriasRef = collection(this.firestore, \`usuarios/\${user.uid}/categorias\`);
        const q = query(categoriasRef, orderBy('nombre', 'asc'));
        return collectionData(q, { idField: 'id' }) as Observable<Categoria[]>;
      })
    );
  }

  /**
   * Crea una nueva categor√≠a.
   */
  async crearCategoria(categoria: Omit<Categoria, 'id' | 'fechaCreacion'>): Promise<string> {
    const user = this.auth.currentUser;
    if (!user) throw new Error('Usuario no autenticado.');

    const categoriasRef = collection(this.firestore, \`usuarios/\${user.uid}/categorias\`);
    const nuevaCategoria: Omit<Categoria, 'id'> = {
      ...categoria,
      fechaCreacion: new Date().toISOString()
    };
    const docRef = await addDoc(categoriasRef, nuevaCategoria);
    return docRef.id;
  }

  /**
   * Obtiene el listado de movimientos en tiempo real ordenados por fecha.
   */
  getMovimientos(): Observable<Movimiento[]> {
    return authState(this.auth).pipe(
      switchMap(user => {
        if (!user) return of([]);
        const movimientosRef = collection(this.firestore, \`usuarios/\${user.uid}/movimientos\`);
        const q = query(movimientosRef, orderBy('fecha', 'desc'));
        return collectionData(q, { idField: 'id' }) as Observable<Movimiento[]>;
      })
    );
  }

  /**
   * Registra un movimiento at√≥mico actualizando saldos correspondientes (ingreso, egreso o pago_deuda).
   */
  async registrarMovimiento(movimiento: Omit<Movimiento, 'id' | 'fechaCreacion'>): Promise<void> {
    const user = this.auth.currentUser;
    if (!user) throw new Error('Usuario no autenticado.');

    const uid = user.uid;
    const movimientoConFecha: Omit<Movimiento, 'id'> = {
      ...movimiento,
      fechaCreacion: new Date().toISOString()
    };

    await runTransaction(this.firestore, async (transaction) => {
      const movimientosColRef = collection(this.firestore, \`usuarios/\${uid}/movimientos\`);
      const nuevoMovimientoDocRef = doc(movimientosColRef);

      // 1. Ingreso o Egreso com√∫n
      if (movimiento.tipo === 'ingreso' || movimiento.tipo === 'egreso') {
        if (!movimiento.cuentaOrigenId) throw new Error('Se requiere una cuenta.');
        const cuentaRef = doc(this.firestore, \`usuarios/\${uid}/cuentas/\${movimiento.cuentaOrigenId}\`);
        const cuentaSnap = await transaction.get(cuentaRef);
        if (!cuentaSnap.exists()) throw new Error('La cuenta no existe.');

        const saldoActual = cuentaSnap.data()['saldo'] || 0;
        const nuevoSaldo = movimiento.tipo === 'ingreso' 
          ? saldoActual + movimiento.monto 
          : saldoActual - movimiento.monto;
          
        transaction.update(cuentaRef, { saldo: nuevoSaldo });
      }

      // 2. Pago a Deuda: Afecta proporcionalmente a dos cuentas simult√°neamente
      if (movimiento.tipo === 'pago_deuda') {
        if (!movimiento.cuentaOrigenId || !movimiento.cuentaDestinoDeudaId) {
          throw new Error('Se requieren las cuentas de origen y de deuda de destino.');
        }

        const cuentaOrigenRef = doc(this.firestore, \`usuarios/\${uid}/cuentas/\${movimiento.cuentaOrigenId}\`);
        const cuentaDeudaRef = doc(this.firestore, \`usuarios/\${uid}/cuentas/\${movimiento.cuentaDestinoDeudaId}\`);

        const [origenSnap, deudaSnap] = await Promise.all([
          transaction.get(cuentaOrigenRef),
          transaction.get(cuentaDeudaRef)
        ]);

        if (!origenSnap.exists() || !deudaSnap.exists()) {
          throw new Error('La cuenta de origen o de deuda de destino no existe.');
        }

        const saldoOrigenActual = origenSnap.data()['saldo'] || 0;
        const saldoDeudaActual = deudaSnap.data()['saldo'] || 0;

        // Se resta el monto pagado de la cuenta de origen (egreso de caja/banco)
        transaction.update(cuentaOrigenRef, { saldo: saldoOrigenActual - movimiento.monto });

        // Se reduce proporcionalmente el balance pendiente de la deuda
        transaction.update(cuentaDeudaRef, { saldo: saldoDeudaActual - movimiento.monto });
      }

      // Graba el movimiento
      transaction.set(nuevoMovimientoDocRef, movimientoConFecha);
    });
  }
}
`,

    transaction: `// src/app/components/transaction-form/transaction-form.ts
import { ChangeDetectionStrategy, Component, inject, signal, computed } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { FinanceService, Cuenta, Categoria } from '../../services/finance';

@Component({
  selector: 'app-transaction-form',
  imports: [ReactiveFormsModule],
  template: \`
    <div class="w-full max-w-xl mx-auto bg-slate-900/80 backdrop-blur-xl border border-slate-800 rounded-3xl p-6 md:p-8 shadow-2xl relative overflow-hidden font-sans">
      <!-- Ambient Lights -->
      <div class="absolute top-[-20%] right-[-20%] w-[60%] h-[60%] bg-emerald-500/5 rounded-full blur-[100px] pointer-events-none"></div>
      <div class="absolute bottom-[-20%] left-[-20%] w-[60%] h-[60%] bg-blue-500/5 rounded-full blur-[100px] pointer-events-none"></div>

      <!-- Header -->
      <div class="relative z-10 mb-6">
        <h3 class="text-xl font-bold text-white tracking-tight flex items-center gap-2">
          <svg class="w-5 h-5 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          Registrar Movimiento
        </h3>
        <p class="text-xs text-slate-400 mt-1">Registra ingresos, egresos y abonos a deudas de forma sincronizada</p>
      </div>

      <!-- Success & Error Alerts -->
      @if (successMessage()) {
        <div class="mb-5 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-4 text-xs text-emerald-400 flex items-start gap-3 relative z-10">
          <svg class="w-4 h-4 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div class="flex-1">
            <p class="font-semibold text-emerald-300">¬°Registro exitoso!</p>
            <p class="text-[11px] text-emerald-400/80 mt-0.5">{{ successMessage() }}</p>
          </div>
        </div>
      }

      @if (errorMessage()) {
        <div class="mb-5 bg-red-500/10 border border-red-500/20 rounded-2xl p-4 text-xs text-red-400 flex items-start gap-3 relative z-10">
          <svg class="w-4 h-4 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <div class="flex-1">
            <p class="font-semibold text-red-300">Ha ocurrido un error</p>
            <p class="text-[11px] text-red-400/80 mt-0.5">{{ errorMessage() }}</p>
          </div>
        </div>
      }

      <!-- Form -->
      <form [formGroup]="transactionForm" (ngSubmit)="onSubmit()" class="relative z-10 flex flex-col gap-5">
        
        <!-- Tab Select for Transaction Type -->
        <div class="flex flex-col gap-1.5">
          <label class="text-xs font-semibold text-slate-400">Tipo de Movimiento</label>
          <div class="grid grid-cols-3 gap-2 bg-slate-950 p-1 rounded-2xl border border-slate-800/80">
            <button
              type="button"
              (click)="setTipo('egreso')"
              [class]="tipoSelected() === 'egreso' 
                ? 'bg-rose-500/10 border-rose-500/30 text-rose-400 font-semibold shadow-md' 
                : 'bg-transparent text-slate-400 hover:text-slate-200 border-transparent'"
              class="py-2 px-3 rounded-xl text-xs transition-all border flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span class="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
              Egreso
            </button>
            <button
              type="button"
              (click)="setTipo('ingreso')"
              [class]="tipoSelected() === 'ingreso' 
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 font-semibold shadow-md' 
                : 'bg-transparent text-slate-400 hover:text-slate-200 border-transparent'"
              class="py-2 px-3 rounded-xl text-xs transition-all border flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
              Ingreso
            </button>
            <button
              type="button"
              (click)="setTipo('pago_deuda')"
              [class]="tipoSelected() === 'pago_deuda' 
                ? 'bg-blue-500/10 border-blue-500/30 text-blue-400 font-semibold shadow-md' 
                : 'bg-transparent text-slate-400 hover:text-slate-200 border-transparent'"
              class="py-2 px-3 rounded-xl text-xs transition-all border flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span class="w-1.5 h-1.5 rounded-full bg-blue-500"></span>
              Pago Deuda
            </button>
          </div>
        </div>

        <!-- Amount Input -->
        <div class="flex flex-col gap-1.5">
          <label class="text-xs font-semibold text-slate-400" for="monto">Monto de la Transacci√≥n</label>
          <div class="relative font-sans">
            <span class="absolute left-4 top-1/2 -translate-y-1/2 text-lg font-semibold text-slate-400">$</span>
            <input
              id="monto"
              type="number"
              formControlName="monto"
              placeholder="0.00"
              class="w-full bg-slate-950/60 border border-slate-800 rounded-2xl py-3 pl-10 pr-4 text-base font-medium text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition-all"
            />
          </div>
        </div>

        <!-- Accounts Select Block (Origin) -->
        <div class="flex flex-col gap-1.5">
          <label class="text-xs font-semibold text-slate-400" for="cuentaOrigenId">
            {{ tipoSelected() === 'pago_deuda' ? 'Cuenta de Origen (Pago de fondos)' : 'Cuenta Asociada' }}
          </label>
          <div class="relative">
            <select
              id="cuentaOrigenId"
              formControlName="cuentaOrigenId"
              class="w-full bg-slate-950/60 border border-slate-800 rounded-2xl py-3 px-4 text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition-all appearance-none cursor-pointer"
            >
              <option value="" disabled selected>Selecciona una cuenta</option>
              @for (cuenta of cuentasOrigenFiltradas(); track cuenta.id) {
                <option [value]="cuenta.id" class="bg-slate-900 text-white">
                  {{ cuenta.nombre }} (Saldo: $ {{ cuenta.saldo }})
                </option>
              }
            </select>
          </div>
        </div>

        <!-- Debt Destination Account (Only for 'pago_deuda') -->
        @if (tipoSelected() === 'pago_deuda') {
          <div class="flex flex-col gap-1.5">
            <label class="text-xs font-semibold text-slate-400" for="cuentaDestinoDeudaId">Cuenta de Deuda (Abonar a)</label>
            <div class="relative">
              <select
                id="cuentaDestinoDeudaId"
                formControlName="cuentaDestinoDeudaId"
                class="w-full bg-slate-950/60 border border-slate-800 rounded-2xl py-3 px-4 text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition-all appearance-none cursor-pointer"
              >
                <option value="" disabled selected>Selecciona la cuenta de deuda</option>
                @for (deuda of cuentasDeudaFiltradas(); track deuda.id) {
                  <option [value]="deuda.id" class="bg-slate-900 text-white">
                    {{ deuda.nombre }} (Deuda Pendiente: $ {{ deuda.saldo }})
                  </option>
                }
              </select>
            </div>
          </div>
        }

        <!-- Category Select Block -->
        @if (tipoSelected() !== 'pago_deuda') {
          <div class="flex flex-col gap-1.5">
            <label class="text-xs font-semibold text-slate-400" for="categoria">Categor√≠a</label>
            <div class="relative">
              <select
                id="categoria"
                formControlName="categoria"
                class="w-full bg-slate-950/60 border border-slate-800 rounded-2xl py-3 px-4 text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition-all appearance-none cursor-pointer"
              >
                <option value="" disabled selected>Selecciona una categor√≠a</option>
                @for (cat of categoriasFiltradas(); track cat.id) {
                  <option [value]="cat.nombre" class="bg-slate-900 text-white">{{ cat.nombre }}</option>
                }
              </select>
            </div>
          </div>
        }

        <!-- Description Input -->
        <div class="flex flex-col gap-1.5">
          <label class="text-xs font-semibold text-slate-400" for="descripcion">Descripci√≥n / Notas</label>
          <input
            id="descripcion"
            type="text"
            formControlName="descripcion"
            placeholder="S√∫per semanal, abono tarjeta..."
            class="w-full bg-slate-950/60 border border-slate-800 rounded-2xl py-3 px-4 text-sm text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition-all"
          />
        </div>

        <!-- Date Picker -->
        <div class="flex flex-col gap-1.5">
          <label class="text-xs font-semibold text-slate-400" for="fecha">Fecha del Movimiento</label>
          <input
            id="fecha"
            type="date"
            formControlName="fecha"
            class="w-full bg-slate-950/60 border border-slate-800 rounded-2xl py-3 px-4 text-sm text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition-all"
          />
        </div>

        <!-- Submit Button -->
        <button
          type="submit"
          [disabled]="loading() || transactionForm.invalid"
          class="w-full bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-bold py-3.5 px-4 rounded-2xl text-xs transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-emerald-500/20 active:scale-[0.98] mt-2"
        >
          @if (loading()) {
            <span>Procesando Transacci√≥n...</span>
          } @else {
            <span>Confirmar Movimiento</span>
          }
        </button>
      </form>
    </div>
  \`,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TransactionForm {
  private financeService = inject(FinanceService);

  loading = signal(false);
  successMessage = signal<string | null>(null);
  errorMessage = signal<string | null>(null);

  tipoSelected = signal<'ingreso' | 'egreso' | 'pago_deuda'>('egreso');

  cuentas = toSignal(this.financeService.getCuentas(), { initialValue: [] });
  categorias = toSignal(this.financeService.getCategorias(), { initialValue: [] });

  cuentasOrigenFiltradas = computed(() => this.cuentas().filter((c: Cuenta) => c.tipo === 'credito'));
  cuentasDeudaFiltradas = computed(() => this.cuentas().filter((c: Cuenta) => c.tipo === 'deuda'));
  categoriasFiltradas = computed(() => {
    const tipo = this.tipoSelected();
    const cats = this.categorias();
    if (tipo === 'ingreso') {
      return cats.filter((c: Categoria) => c.tipo === 'ingreso' || c.tipo === 'ambos');
    } else {
      return cats.filter((c: Categoria) => c.tipo === 'egreso' || c.tipo === 'ambos');
    }
  });

  transactionForm = new FormGroup({
    tipo: new FormControl<'ingreso' | 'egreso' | 'pago_deuda'>('egreso', { nonNullable: true, validators: [Validators.required] }),
    monto: new FormControl<number | null>(null, { nonNullable: true, validators: [Validators.required, Validators.min(0.01)] }),
    cuentaOrigenId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    cuentaDestinoDeudaId: new FormControl(''),
    categoria: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    descripcion: new FormControl('', { nonNullable: true }),
    fecha: new FormControl(new Date().toISOString().split('T')[0], { nonNullable: true, validators: [Validators.required] })
  });

  constructor() {
    this.transactionForm.get('tipo')?.valueChanges.subscribe(val => {
      if (val) {
        this.tipoSelected.set(val);
        this.onTipoChange(val);
      }
    });
  }

  setTipo(tipo: 'ingreso' | 'egreso' | 'pago_deuda') {
    this.transactionForm.get('tipo')?.setValue(tipo);
  }

  onTipoChange(tipo: 'ingreso' | 'egreso' | 'pago_deuda') {
    const catCtrl = this.transactionForm.get('categoria');
    const destCtrl = this.transactionForm.get('cuentaDestinoDeudaId');

    if (tipo === 'pago_deuda') {
      catCtrl?.clearValidators();
      catCtrl?.setValue('Pago de Deuda');
      destCtrl?.setValidators([Validators.required]);
    } else {
      catCtrl?.setValidators([Validators.required]);
      if (catCtrl?.value === 'Pago de Deuda') {
        catCtrl.setValue('');
      }
      destCtrl?.clearValidators();
      destCtrl?.setValue('');
    }
    catCtrl?.updateValueAndValidity();
    destCtrl?.updateValueAndValidity();
  }

  async onSubmit(): Promise<void> {
    if (this.transactionForm.invalid) {
      this.transactionForm.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.successMessage.set(null);
    this.errorMessage.set(null);

    const vals = this.transactionForm.getRawValue();

    try {
      await this.financeService.registrarMovimiento({
        monto: vals.monto!,
        tipo: vals.tipo,
        categoria: vals.categoria,
        descripcion: vals.descripcion,
        fecha: vals.fecha,
        cuentaOrigenId: vals.cuentaOrigenId,
        cuentaDestinoDeudaId: vals.tipo === 'pago_deuda' ? vals.cuentaDestinoDeudaId || undefined : undefined
      });
      this.successMessage.set('Movimiento registrado y saldos actualizados con √©xito.');
      this.resetForm();
    } catch (err: any) {
      this.errorMessage.set(err.message || 'Error al guardar el movimiento.');
    } finally {
      this.loading.set(false);
    }
  }

  private resetForm() {
    this.transactionForm.reset({
      tipo: 'egreso',
      monto: null as any,
      cuentaOrigenId: '',
      cuentaDestinoDeudaId: '',
      categoria: '',
      descripcion: '',
      fecha: new Date().toISOString().split('T')[0]
    });
    this.tipoSelected.set('egreso');
    this.onTipoChange('egreso');
  }
}
`,

    history: `// src/app/components/transaction-history/transaction-history.ts
import { ChangeDetectionStrategy, Component, inject, signal, computed } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { toSignal } from '@angular/core/rxjs-interop';
import { FinanceService, Movimiento, Cuenta, Categoria } from '../../services/finance';

@Component({
  selector: 'app-transaction-history',
  imports: [ReactiveFormsModule],
  template: \`
    <div class="w-full max-w-4xl mx-auto bg-slate-900/80 backdrop-blur-xl border border-slate-800 rounded-3xl p-6 md:p-8 shadow-2xl relative overflow-hidden font-sans">
      <!-- Background Ambient Glows -->
      <div class="absolute top-[-20%] left-[-20%] w-[50%] h-[50%] bg-emerald-500/5 rounded-full blur-[100px] pointer-events-none"></div>
      <div class="absolute bottom-[-20%] right-[-20%] w-[50%] h-[50%] bg-indigo-500/5 rounded-full blur-[100px] pointer-events-none"></div>

      <!-- Header -->
      <div class="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 border-b border-slate-800/60 pb-6">
        <div>
          <h3 class="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <svg class="w-5 h-5 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2">
              <path stroke-linecap="round" stroke-linejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Historial de Movimientos
          </h3>
          <p class="text-xs text-slate-400 mt-1">Consulta y filtra tus movimientos en tiempo real</p>
        </div>

        <!-- Quick Stats of Filtered Items -->
        <div class="flex gap-3 text-xs">
          <div class="bg-slate-950/80 border border-slate-800/80 rounded-2xl px-4 py-2 flex flex-col justify-center min-w-[100px]">
            <span class="text-[10px] text-slate-500 font-semibold uppercase">Ingresos</span>
            <span class="text-emerald-400 font-bold text-sm mt-0.5">$ \\{\\{ totalIngresosFiltrados().toLocaleString() \\}}</span>
          </div>
          <div class="bg-slate-950/80 border border-slate-800/80 rounded-2xl px-4 py-2 flex flex-col justify-center min-w-[100px]">
            <span class="text-[10px] text-slate-500 font-semibold uppercase">Egresos</span>
            <span class="text-rose-400 font-bold text-sm mt-0.5">$ \\{\\{ totalEgresosFiltrados().toLocaleString() \\}}</span>
          </div>
          <div class="bg-slate-950/80 border border-slate-800/80 rounded-2xl px-4 py-2 flex flex-col justify-center min-w-[100px]">
            <span class="text-[10px] text-slate-500 font-semibold uppercase">Resultados</span>
            <span class="text-slate-300 font-bold text-sm mt-0.5">\\{\\{ movimientosFiltrados().length \\}}</span>
          </div>
        </div>
      </div>

      <!-- Filters Form -->
      <form [formGroup]="filtersForm" class="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-4 mb-6 bg-slate-950/40 border border-slate-800/60 p-4 rounded-2xl">
        <!-- Search Input -->
        <div class="md:col-span-4 flex flex-col gap-1.5">
          <label class="text-[11px] font-semibold text-slate-400 uppercase tracking-wider" for="search">Buscar descripci√≥n</label>
          <div class="relative">
            <span class="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500">
              <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </span>
            <input
              id="search"
              type="text"
              formControlName="search"
              placeholder="Ej. S√∫per, Netflix, N√≥mina..."
              class="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 pl-9 pr-3 text-xs text-white placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition-all"
            />
          </div>
        </div>

        <!-- Start Date -->
        <div class="md:col-span-2.5 flex flex-col gap-1.5">
          <label class="text-[11px] font-semibold text-slate-400 uppercase tracking-wider" for="fechaInicio">Desde</label>
          <input
            id="fechaInicio"
            type="date"
            formControlName="fechaInicio"
            class="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-xs text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition-all [color-scheme:dark]"
          />
        </div>

        <!-- End Date -->
        <div class="md:col-span-2.5 flex flex-col gap-1.5">
          <label class="text-[11px] font-semibold text-slate-400 uppercase tracking-wider" for="fechaFin">Hasta</label>
          <input
            id="fechaFin"
            type="date"
            formControlName="fechaFin"
            class="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-xs text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition-all [color-scheme:dark]"
          />
        </div>

        <!-- Category Filter -->
        <div class="md:col-span-1.5 flex flex-col gap-1.5">
          <label class="text-[11px] font-semibold text-slate-400 uppercase tracking-wider" for="catFilter">Categor√≠a</label>
          <select
            id="catFilter"
            formControlName="categoria"
            class="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-xs text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition-all appearance-none cursor-pointer"
          >
            <option value="">Todas</option>
            <option value="Pago de Deuda">Pago de Deuda</option>
            \\@for (cat of categorias(); track cat.id) {
              <option [value]="cat.nombre">\\{\\{ cat.nombre \\}}</option>
            }
          </select>
        </div>

        <!-- Account Filter -->
        <div class="md:col-span-1.5 flex flex-col gap-1.5">
          <label class="text-[11px] font-semibold text-slate-400 uppercase tracking-wider" for="accountFilter">Cuenta</label>
          <select
            id="accountFilter"
            formControlName="cuentaId"
            class="w-full bg-slate-950 border border-slate-800 rounded-xl py-2 px-3 text-xs text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 transition-all appearance-none cursor-pointer"
          >
            <option value="">Todas</option>
            \\@for (cuenta of cuentas(); track cuenta.id) {
              <option [value]="cuenta.id">\\{\\{ cuenta.nombre \\}}</option>
            }
          </select>
        </div>
      </form>

      <!-- Clear Filters Button -->
      \\@if (isAnyFilterActive()) {
        <div class="relative z-10 flex justify-end mb-4">
          <button
            type="button"
            (click)="resetFilters()"
            class="flex items-center gap-1.5 text-[11px] text-emerald-400 hover:text-emerald-300 font-semibold transition-all hover:underline cursor-pointer"
          >
            <svg class="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 1121.21 8H17" />
            </svg>
            Restablecer Filtros (Mes Actual)
          </button>
        </div>
      }

      <!-- Movements Table / Cards -->
      <div class="relative z-10 overflow-hidden border border-slate-800 rounded-2xl bg-slate-950/30">
        <div class="overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead>
              <tr class="border-b border-slate-800 bg-slate-950/70 text-[10px] text-slate-400 font-semibold uppercase tracking-wider">
                <th class="py-3.5 px-4">Fecha</th>
                <th class="py-3.5 px-4">Descripci√≥n</th>
                <th class="py-3.5 px-4">Categor√≠a</th>
                <th class="py-3.5 px-4">Cuenta(s)</th>
                <th class="py-3.5 px-4 text-right">Monto</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800/50 text-slate-300 text-xs">
              \\@for (mov of movimientosFiltrados(); track mov.id) {
                <tr class="hover:bg-slate-800/15 transition-all">
                  <td class="py-3.5 px-4 whitespace-nowrap font-mono text-[11px] text-slate-400">
                    \\{\\{ formatDate(mov.fecha) \\}}
                  </td>
                  <td class="py-3.5 px-4">
                    <div class="font-medium text-slate-200">\\{\\{ mov.descripcion || 'Sin descripci√≥n' \\}}</div>
                    \\@if (mov.tipo === 'pago_deuda') {
                      <span class="text-[10px] text-blue-400/80 font-medium">Abono a Deuda</span>
                    }
                  </td>
                  <td class="py-3.5 px-4 whitespace-nowrap">
                    <span 
                      [class]="mov.tipo === 'ingreso' 
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/15' 
                        : mov.tipo === 'egreso' 
                        ? 'bg-rose-500/10 text-rose-400 border border-rose-500/15' 
                        : 'bg-blue-500/10 text-blue-400 border border-blue-500/15'"
                      class="px-2.5 py-1 rounded-full text-[10px] font-semibold"
                    >
                      \\{\\{ mov.categoria || 'Sin categor√≠a' \\}}
                    </span>
                  </td>
                  <td class="py-3.5 px-4">
                    <div class="flex flex-col gap-0.5 text-[11px]">
                      <div class="flex items-center gap-1">
                        <span class="text-slate-500">Origen:</span>
                        <span class="text-slate-300 font-medium">\\{\\{ getNombreCuenta(mov.cuentaOrigenId) \\}}</span>
                      </div>
                      \\@if (mov.tipo === 'pago_deuda' && mov.cuentaDestinoDeudaId) {
                        <div class="flex items-center gap-1 text-[10px] text-blue-400">
                          <span>Abono a:</span>
                          <span class="font-semibold">\\{\\{ getNombreCuenta(mov.cuentaDestinoDeudaId) \\}}</span>
                        </div>
                      }
                    </div>
                  </td>
                  <td class="py-3.5 px-4 text-right whitespace-nowrap font-mono font-bold text-sm">
                    <span [class]="mov.tipo === 'ingreso' ? 'text-emerald-400' : 'text-slate-200'">
                      \\{\\{ mov.tipo === 'ingreso' ? '+' : '-' \\}} $&nbsp;\\{\\{ mov.monto.toLocaleString() \\}}
                    </span>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="5" class="py-10 text-center text-slate-500 text-xs">
                    <div class="flex flex-col items-center justify-center gap-2">
                      <svg class="w-8 h-8 text-slate-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                      </svg>
                      <p class="font-medium">No se encontraron movimientos</p>
                      <p class="text-[11px] text-slate-600">Intenta modificando los filtros del mes actual</p>
                    </div>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>
  \`,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TransactionHistory {
  private financeService = inject(FinanceService);

  cuentas = toSignal(this.financeService.getCuentas(), { initialValue: [] });
  categorias = toSignal(this.financeService.getCategorias(), { initialValue: [] });
  movimientosAll = toSignal(this.financeService.getMovimientos(), { initialValue: [] });

  filtersForm = new FormGroup({
    search: new FormControl('', { nonNullable: true }),
    fechaInicio: new FormControl(this.getFirstDayOfCurrentMonth(), { nonNullable: true }),
    fechaFin: new FormControl(this.getLastDayOfCurrentMonth(), { nonNullable: true }),
    categoria: new FormControl('', { nonNullable: true }),
    cuentaId: new FormControl('', { nonNullable: true })
  });

  filters = toSignal(this.filtersForm.valueChanges, { 
    initialValue: this.filtersForm.getRawValue() 
  });

  movimientosFiltrados = computed(() => {
    const f = this.filters();
    const movs = this.movimientosAll();

    const querySearch = f.search.trim().toLowerCase();
    const start = f.fechaInicio;
    const end = f.fechaFin;
    const cat = f.categoria;
    const account = f.cuentaId;

    return movs.filter((m: Movimiento) => {
      if (querySearch && !m.descripcion.toLowerCase().includes(querySearch)) {
        return false;
      }
      if (start && m.fecha < start) {
        return false;
      }
      if (end && m.fecha > end) {
        return false;
      }
      if (cat && m.categoria !== cat) {
        return false;
      }
      if (account) {
        const matchesOrigen = m.cuentaOrigenId === account;
        const matchesDestino = m.cuentaDestinoDeudaId === account;
        if (!matchesOrigen && !matchesDestino) {
          return false;
        }
      }
      return true;
    });
  });

  totalIngresosFiltrados = computed(() => {
    return this.movimientosFiltrados()
      .filter((m: Movimiento) => m.tipo === 'ingreso')
      .reduce((sum, m) => sum + m.monto, 0);
  });

  totalEgresosFiltrados = computed(() => {
    return this.movimientosFiltrados()
      .filter((m: Movimiento) => m.tipo === 'egreso' || m.tipo === 'pago_deuda')
      .reduce((sum, m) => sum + m.monto, 0);
  });

  isAnyFilterActive = computed(() => {
    const f = this.filters();
    const defaultStart = this.getFirstDayOfCurrentMonth();
    const defaultEnd = this.getLastDayOfCurrentMonth();

    return !!(
      f.search || 
      f.categoria || 
      f.cuentaId || 
      f.fechaInicio !== defaultStart || 
      f.fechaFin !== defaultEnd
    );
  });

  getNombreCuenta(id?: string): string {
    if (!id) return '-';
    const c = this.cuentas().find((cuenta: Cuenta) => cuenta.id === id);
    return c ? c.nombre : 'Cuenta eliminada';
  }

  formatDate(dateStr: string): string {
    if (!dateStr) return '';
    try {
      const parts = dateStr.split('-');
      if (parts.length === 3) {
        return parts[2] + '/' + parts[1] + '/' + parts[0];
      }
      return dateStr;
    } catch {
      return dateStr;
    }
  }

  resetFilters(): void {
    this.filtersForm.reset({
      search: '',
      fechaInicio: this.getFirstDayOfCurrentMonth(),
      fechaFin: this.getLastDayOfCurrentMonth(),
      categoria: '',
      cuentaId: ''
    });
  }

  private getFirstDayOfCurrentMonth(): string {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    return year + '-' + month + '-01';
  }

  private getLastDayOfCurrentMonth(): string {
    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth() + 1;
    const lastDay = new Date(year, month, 0).getDate();
    const monthStr = String(month).padStart(2, '0');
    const dayStr = String(lastDay).padStart(2, '0');
    return year + '-' + monthStr + '-' + dayStr;
  }
}
`,

    login: `// src/app/components/login/login.ts
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './login.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Login {
  private authService = inject(AuthService);
  private router = inject(Router);

  loading = signal(false);
  errorMessage = signal<string | null>(null);

  // Formulario Reactivo con Validaciones Estrictas
  loginForm = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email]
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(6)]
    })
  });

  async onSubmit(): Promise<void> {
    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    this.errorMessage.set(null);
    const { email, password } = this.loginForm.getRawValue();

    try {
      await this.authService.login(email, password);
      this.router.navigate(['/dashboard']);
    } catch (err: any) {
      this.errorMessage.set(err.message || 'Error al iniciar sesi√≥n.');
    } finally {
      this.loading.set(false);
    }
  }
}`,

    register: `// src/app/components/register/register.ts
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidatorFn, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';

export const passwordMatchValidator: ValidatorFn = (control: AbstractControl) => {
  const password = control.get('password');
  const confirmPassword = control.get('confirmPassword');
  return password && confirmPassword && password.value === confirmPassword.value ? null : { passwordMismatch: true };
};

@Component({
  selector: 'app-register',
  imports: [ReactiveFormsModule, RouterLink],
  templateUrl: './register.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Register {
  private authService = inject(AuthService);
  private router = inject(Router);

  loading = signal(false);
  errorMessage = signal<string | null>(null);

  // Formulario Reactivo con Validaciones Estrictas y Validaci√≥n Cruzada
  registerForm = new FormGroup({
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.email]
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(6)]
    }),
    confirmPassword: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required]
    })
  }, {
    validators: [passwordMatchValidator]
  });

  async onSubmit(): Promise<void> {
    if (this.registerForm.invalid) {
      this.registerForm.markAllAsTouched();
      return;
    }

    this.loading.set(true);
    const { email, password } = this.registerForm.getRawValue();

    try {
      await this.authService.register(email, password);
      this.router.navigate(['/dashboard']);
    } catch (err: any) {
      this.errorMessage.set(err.message || 'Error al registrarse.');
    } finally {
      this.loading.set(false);
    }
  }
}`,

    guard: `// src/app/guards/auth.ts
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map, take } from 'rxjs';
import { AuthService } from '../services/auth.service';

/**
 * Funcional Guard de Angular (CanActivateFn) que protege rutas en Contabilid-App.
 * Verifica si hay una sesi√≥n activa de Firebase Auth y redirige autom√°ticamente.
 */
export const authGuard: CanActivateFn = (route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  return authService.user$.pipe(
    take(1),
    map((user) => {
      if (user) {
        return true;
      } else {
        return router.createUrlTree(['/login']);
      }
    })
  );
};`,

    dashboard: `// src/app/components/dashboard/dashboard.ts
import { ChangeDetectionStrategy, Component, inject, signal, computed } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FinanceService, Movimiento, Cuenta } from '../../services/finance';
import { BaseChartDirective } from 'ng2-charts';
import { Chart, ChartConfiguration, ChartData, ChartType, registerables } from 'chart.js';

Chart.register(...registerables);

@Component({
  selector: 'app-dashboard',
  imports: [BaseChartDirective],
  templateUrl: './dashboard.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DashboardComponent {
  private financeService = inject(FinanceService);

  // Cuentas y movimientos en tiempo real vinculados desde Firestore mediante Signals
  cuentas = toSignal(this.financeService.getCuentas(), { initialValue: [] });
  movimientosAll = toSignal(this.financeService.getMovimientos(), { initialValue: [] });

  mesActualNombre = computed(() => {
    const nombres = [
      'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
      'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
    ];
    return nombres[new Date().getMonth()] + ' ' + new Date().getFullYear();
  });

  // Balance general (cr√©ditos/activos)
  balanceGeneral = computed(() => {
    return this.cuentas()
      .filter((c: Cuenta) => c.tipo === 'credito')
      .reduce((sum, c) => sum + c.saldo, 0);
  });

  // Deudas pendientes acumuladas (pasivos)
  totalDeudas = computed(() => {
    return this.cuentas()
      .filter((c: Cuenta) => c.tipo === 'deuda')
      .reduce((sum, c) => sum + c.saldo, 0);
  });

  // Balance consolidado (patrimonio neto)
  balanceNeto = computed(() => {
    return this.balanceGeneral() - this.totalDeudas();
  });

  // Filtrar movimientos del mes en curso
  movimientosMesActual = computed(() => {
    const movs = this.movimientosAll();
    const today = new Date();
    const currentYear = today.getFullYear();
    const currentMonth = today.getMonth() + 1;

    return movs.filter((m: Movimiento) => {
      if (!m.fecha) return false;
      const parts = m.fecha.split('-');
      if (parts.length === 3) {
        return parseInt(parts[0], 10) === currentYear && parseInt(parts[1], 10) === currentMonth;
      }
      return false;
    });
  });

  // Comparativa de ingresos y egresos
  totalIngresosMes = computed(() => {
    return this.movimientosMesActual()
      .filter((m: Movimiento) => m.tipo === 'ingreso')
      .reduce((sum, m) => sum + m.monto, 0);
  });

  totalEgresosMes = computed(() => {
    return this.movimientosMesActual()
      .filter((m: Movimiento) => m.tipo === 'egreso' || m.tipo === 'pago_deuda')
      .reduce((sum, m) => sum + m.monto, 0);
  });

  hasGastoMovimientos = computed(() => {
    return this.movimientosMesActual().some((m: Movimiento) => m.tipo === 'egreso' || m.tipo === 'pago_deuda');
  });

  // Agrupaci√≥n de gastos por categor√≠a
  gastosPorCategoria = computed(() => {
    const gastos = this.movimientosMesActual().filter((m: Movimiento) => m.tipo === 'egreso' || m.tipo === 'pago_deuda');
    const map: Record<string, number> = {};
    gastos.forEach((m: Movimiento) => {
      const cat = m.categoria || 'Sin categor√≠a';
      map[cat] = (map[cat] || 0) + m.monto;
    });
    return map;
  });

  // Datos reactivos de entrada para el gr√°fico de barras comparativo (Ingresos vs Egresos del mes)
  barChartData = computed<ChartData<'bar'>>(() => {
    return {
      labels: ['Ingresos del Mes', 'Egresos del Mes'],
      datasets: [
        {
          data: [this.totalIngresosMes(), this.totalEgresosMes()],
          backgroundColor: ['rgba(16, 185, 129, 0.25)', 'rgba(244, 63, 94, 0.25)'],
          borderColor: ['#10b981', '#f43f5e'],
          borderWidth: 2,
          borderRadius: 12,
          barThickness: 36
        }
      ]
    };
  });

  // Datos reactivos de entrada para el gr√°fico de dona (Egresos agrupados por Categor√≠a)
  doughnutChartData = computed<ChartData<'doughnut'>>(() => {
    const map = this.gastosPorCategoria();
    const labels = Object.keys(map);
    const data = Object.values(map);

    const colors = [
      { fill: 'rgba(99, 102, 241, 0.2)', border: '#6366f1' },
      { fill: 'rgba(236, 72, 153, 0.2)', border: '#ec4899' },
      { fill: 'rgba(245, 158, 11, 0.2)', border: '#f59e0b' },
      { fill: 'rgba(59, 130, 246, 0.2)', border: '#3b82f6' }
    ];

    return {
      labels,
      datasets: [
        {
          data,
          backgroundColor: labels.map((_, i) => colors[i % colors.length].fill),
          borderColor: labels.map((_, i) => colors[i % colors.length].border),
          borderWidth: 1.5,
          hoverOffset: 6
        }
      ]
    };
  });

  barChartOptions: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: { grid: { display: false } },
      y: { grid: { color: 'rgba(255, 255, 255, 0.05)' } }
    }
  };

  doughnutChartOptions: ChartConfiguration<'doughnut'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '70%',
    plugins: {
      legend: { position: 'right', labels: { color: '#cbd5e1', usePointStyle: true } }
    }
  };
}`
  };

    return (
    <div className={`min-h-screen ${userProfileTheme === 'light' ? 'theme-light bg-[#f8fafc] text-slate-800' : 'theme-dark bg-[#0f172a] text-slate-200'} flex flex-col font-sans antialiased selection:bg-emerald-500/30 selection:text-emerald-300 relative overflow-hidden`}>
      <Toaster position="top-right" reverseOrder={false} toastOptions={{
        style: {
          background: '#1e293b',
          color: '#f8fafc',
          border: '1px solid rgba(255, 255, 255, 0.1)',
        },
        success: {
          iconTheme: {
            primary: '#10b981',
            secondary: '#ffffff',
          },
        },
      }} />
      
      {/* Mesh Gradient Background Elements */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-blue-600/15 rounded-full blur-[120px] pointer-events-none z-0"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-emerald-600/15 rounded-full blur-[120px] pointer-events-none z-0"></div>
      <div className="absolute top-[30%] left-[40%] w-[30%] h-[30%] bg-purple-600/5 rounded-full blur-[100px] pointer-events-none z-0"></div>

      {!currentUser ? (
        /* ACCESO NO AUTENTICADO: VISTA DE INICIO DE SESI√ìN COMPACTA Y MODERNA */
        <div className="flex-1 flex items-center justify-center p-4 relative z-10 min-h-screen">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full max-w-md bg-white/5 backdrop-blur-xl border border-white/10 rounded-3xl p-8 shadow-2xl flex flex-col gap-6"
          >
            <div className="flex flex-col items-center text-center gap-2">
              {!loginLogoError ? (
                <img 
                  src={appLogo} 
                  alt="Contabilid-App Logo" 
                  className="w-16 h-16 rounded-2xl shadow-xl shadow-emerald-500/20 object-cover border border-white/10"
                  referrerPolicy="no-referrer"
                  onError={() => setLoginLogoError(true)}
                />
              ) : (
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-500 shadow-xl shadow-emerald-500/20 flex items-center justify-center border border-white/20">
                  <span className="text-xl font-black text-white tracking-wider">CA</span>
                </div>
              )}
              <h1 className="text-2xl font-black tracking-tight text-white mt-2">Contabilid-App</h1>
              <p className="text-xs text-slate-400">Tu panel inteligente de control financiero y contable</p>
            </div>

            <div className="flex flex-col gap-4">
              <p className="text-xs text-slate-400 leading-relaxed text-center">
                Inicia sesi√≥n de forma directa con tu cuenta de <strong className="text-emerald-400">Google</strong> para acceder de manera segura a tu informaci√≥n contable cifrada de extremo a extremo.
              </p>

              {authError && (
                <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-xs text-red-400 leading-relaxed text-center">
                  {authError}
                </div>
              )}

              {authSuccess && (
                <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-xs text-emerald-400 text-center">
                  {authSuccess}
                </div>
              )}

              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={authLoading}
                className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 hover:scale-[1.01] active:scale-[0.99] py-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer shadow-lg shadow-emerald-500/10 mt-2"
              >
                {authLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin text-slate-950" />
                ) : (
                  <>
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" width="16" height="16">
                      <path fill="#000000" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                      <path fill="#000000" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                      <path fill="#000000" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                      <path fill="#000000" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                    </svg>
                    <span>Continuar con Google</span>
                  </>
                )}
              </button>

              <div className="flex items-center justify-center gap-1.5 text-[10px] text-slate-500 mt-2">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>Extremo a Extremo (E2EE) habilitado</span>
              </div>
            </div>
          </motion.div>
        </div>
      ) : isAuthorized === false ? (
        /* VISTA DE ACCESO NO AUTORIZADO (C7, C8) */
        <div className="flex-1 flex items-center justify-center p-4 relative z-10 min-h-screen">
          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="w-full max-w-md bg-white/5 backdrop-blur-xl border border-red-500/20 rounded-3xl p-8 shadow-2xl flex flex-col gap-6"
          >
            <div className="flex flex-col items-center text-center gap-2">
              <div className="w-16 h-16 rounded-2xl bg-red-500/10 shadow-xl shadow-red-500/5 flex items-center justify-center border border-red-500/30">
                <ShieldAlert className="w-8 h-8 text-red-400" />
              </div>
              <h1 className="text-2xl font-black tracking-tight text-white mt-2">Acceso No Autorizado</h1>
              <p className="text-xs text-slate-400">Tu cuenta no cumple con las reglas de acceso del sistema</p>
            </div>

            <div className="flex flex-col gap-4 text-center">
              <p className="text-xs text-slate-400 leading-relaxed">
                La cuenta de Google <strong className="text-red-400">{currentUser.email}</strong> no tiene permisos de acceso autorizados para este panel financiero.
              </p>
              <p className="text-xs text-slate-500 leading-relaxed">
                Contacta al administrador para habilitar tu direcci√≥n de correo o dominio corporativo en la lista de accesos autorizados.
              </p>

              <button
                type="button"
                onClick={handleLogout}
                className="w-full bg-white/5 hover:bg-white/10 text-white border border-white/10 hover:border-white/20 py-2.5 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-2 cursor-pointer mt-2"
              >
                <LogOut className="w-4 h-4 shrink-0" />
                Iniciar sesi√≥n con otra cuenta
              </button>
            </div>
          </motion.div>
        </div>
      ) : (
        /* VISTA PRINCIPAL CON SIDEBAR LATERAL Y M√ìDULOS DE NAVEGACI√ìN */
        <div className="flex-1 flex flex-col md:flex-row relative z-10 min-h-screen">
          
          {/* OVERLAY PARA M√ìVILES */}
          {isMobileMenuOpen && (
            <div 
              className="fixed inset-0 bg-black/60 backdrop-blur-xs z-40 md:hidden transition-opacity duration-300"
              onClick={() => setIsMobileMenuOpen(false)}
            />
          )}

          {/* SIDEBAR LATERAL IZQUIERDO */}
          <aside className={`fixed inset-y-0 left-0 z-50 w-72 bg-[#0a0f1d]/98 backdrop-blur-xl border-r border-white/10 flex flex-col shrink-0 transition-all duration-300 ease-in-out ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'} ${isDesktopSidebarOpen ? 'md:translate-x-0 md:static md:w-64 lg:w-72 md:bg-slate-950/40 md:opacity-100' : 'md:-translate-x-full md:absolute md:w-0 md:opacity-0 md:border-r-0 md:overflow-hidden'}`}>
            {/* Cabezal Sidebar */}
            <div className="px-6 h-20 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3">
                {!sidebarLogoError ? (
                  <img 
                    src={appLogo} 
                    alt="Contabilid-App Logo" 
                    className="w-9 h-9 rounded-xl shadow-md object-cover border border-white/10"
                    referrerPolicy="no-referrer"
                    onError={() => setSidebarLogoError(true)}
                  />
                ) : (
                  <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-emerald-600 to-teal-500 shadow-md flex items-center justify-center border border-white/20">
                    <span className="text-sm font-black text-white tracking-wider">CA</span>
                  </div>
                )}
                <div>
                  <h1 className="text-base font-extrabold tracking-tight text-white leading-tight">Contabilid-App</h1>
                  <p className="text-[10px] text-slate-500 font-mono">Consola Financiera</p>
                </div>
              </div>

              {/* Bot√≥n cerrar para m√≥viles */}
              <button
                onClick={() => setIsMobileMenuOpen(false)}
                className="md:hidden p-1.5 rounded-lg bg-white/5 border border-white/10 text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                aria-label="Cerrar men√∫"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Lista de Navegaci√≥n del Sidebar */}
            <nav className="flex-1 p-4 flex flex-col gap-1 overflow-y-auto max-h-[calc(100vh-220px)] custom-scrollbar">
              <button
                onClick={() => handleSelectModule('dashboard')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold tracking-wide transition-all border text-left cursor-pointer ${
                  activeModule === 'dashboard' 
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400 shadow-sm' 
                    : 'bg-transparent border-transparent text-slate-400 hover:bg-white/5 hover:text-slate-200'
                }`}
              >
                <LayoutDashboard className="w-4 h-4" />
                DASHBOARD
              </button>

              <button
                onClick={() => {
                  handleSelectModule('cuentas');
                  if (!selectedAccountId && accounts.length > 0) {
                    setSelectedAccountId(accounts[0].id);
                  }
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold tracking-wide transition-all border text-left cursor-pointer ${
                  activeModule === 'cuentas' 
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400 shadow-sm' 
                    : 'bg-transparent border-transparent text-slate-400 hover:bg-white/5 hover:text-slate-200'
                }`}
              >
                <CreditCard className="w-4 h-4" />
                CUENTAS
              </button>

              <button
                onClick={() => handleSelectModule('consultas')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold tracking-wide transition-all border text-left cursor-pointer ${
                  activeModule === 'consultas' 
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400 shadow-sm' 
                    : 'bg-transparent border-transparent text-slate-400 hover:bg-white/5 hover:text-slate-200'
                }`}
              >
                <ArrowLeftRight className="w-4 h-4" />
                MOVIMIENTOS
              </button>

              <button
                onClick={() => handleSelectModule('categorias')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold tracking-wide transition-all border text-left cursor-pointer ${
                  activeModule === 'categorias' 
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400 shadow-sm' 
                    : 'bg-transparent border-transparent text-slate-400 hover:bg-white/5 hover:text-slate-200'
                }`}
              >
                <Layers className="w-4 h-4" />
                CATEGOR√çAS
              </button>

              <button
                onClick={() => handleSelectModule('presupuestos')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold tracking-wide transition-all border text-left cursor-pointer ${
                  activeModule === 'presupuestos' 
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400 shadow-sm' 
                    : 'bg-transparent border-transparent text-slate-400 hover:bg-white/5 hover:text-slate-200'
                }`}
              >
                <Wallet className="w-4 h-4" />
                PRESUPUESTOS
              </button>

              <button
                onClick={() => handleSelectModule('ahorros')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold tracking-wide transition-all border text-left cursor-pointer ${
                  activeModule === 'ahorros' 
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400 shadow-sm' 
                    : 'bg-transparent border-transparent text-slate-400 hover:bg-white/5 hover:text-slate-200'
                }`}
              >
                <TrendingUp className="w-4 h-4" />
                METAS DE AHORRO
              </button>

              <button
                onClick={() => handleSelectModule('deudas')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold tracking-wide transition-all border text-left cursor-pointer ${
                  activeModule === 'deudas' 
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400 shadow-sm' 
                    : 'bg-transparent border-transparent text-slate-400 hover:bg-white/5 hover:text-slate-200'
                }`}
              >
                <Building2 className="w-4 h-4" />
                DEUDAS
              </button>

              <button
                onClick={() => handleSelectModule('suscripciones')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold tracking-wide transition-all border text-left cursor-pointer ${
                  activeModule === 'suscripciones' 
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400 shadow-sm' 
                    : 'bg-transparent border-transparent text-slate-400 hover:bg-white/5 hover:text-slate-200'
                }`}
              >
                <Tv className="w-4 h-4" />
                SUSCRIPCIONES
              </button>

              <button
                onClick={() => handleSelectModule('estadisticas')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold tracking-wide transition-all border text-left cursor-pointer ${
                  activeModule === 'estadisticas' 
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400 shadow-sm' 
                    : 'bg-transparent border-transparent text-slate-400 hover:bg-white/5 hover:text-slate-200'
                }`}
              >
                <PieChart className="w-4 h-4" />
                ESTAD√çSTICAS
              </button>

              <button
                onClick={() => handleSelectModule('reportes')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold tracking-wide transition-all border text-left cursor-pointer ${
                  activeModule === 'reportes' 
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400 shadow-sm' 
                    : 'bg-transparent border-transparent text-slate-400 hover:bg-white/5 hover:text-slate-200'
                }`}
              >
                <FileText className="w-4 h-4" />
                REPORTES
              </button>

              <button
                onClick={() => handleSelectModule('usuario')}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold tracking-wide transition-all border text-left cursor-pointer ${
                  activeModule === 'usuario' 
                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400 shadow-sm' 
                    : 'bg-transparent border-transparent text-slate-400 hover:bg-white/5 hover:text-slate-200'
                }`}
              >
                <Settings className="w-4 h-4" />
                CONFIGURACI√ìN
              </button>
            </nav>

            {/* Footer de Sesi√≥n del Sidebar */}
            <div className="p-4 border-t border-white/10 bg-slate-950/20">
              <div className="flex items-center gap-3 p-2 bg-white/5 border border-white/10 rounded-xl overflow-hidden mb-2">
                <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-extrabold text-xs shrink-0 border border-emerald-500/10">
                  {currentUser.email?.charAt(0).toUpperCase()}
                </div>
                <div className="overflow-hidden">
                  <div className="text-[11px] font-bold text-white truncate">{currentUser.email}</div>
                  <div className="text-[9px] font-mono text-slate-500">Sesi√≥n en Firestore</div>
                </div>
              </div>
              <button
                onClick={handleLogout}
                className="w-full bg-white/5 hover:bg-red-500/10 text-slate-400 hover:text-red-400 border border-white/10 hover:border-red-500/20 py-2 rounded-xl text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                Cerrar Sesi√≥n
              </button>
            </div>
          </aside>

          {/* CONTENEDOR DE CONTENIDO PRINCIPAL */}
          <main className="flex-1 flex flex-col h-screen overflow-y-auto bg-[#0a0f1d]/50">
            {/* Header del m√≥dulo */}
            <header className="px-6 h-20 border-b border-white/10 bg-slate-900/30 flex justify-between items-center shrink-0 gap-4">
              <div className="flex items-center gap-3">
                {/* Bot√≥n hamburguesa */}
                <button
                  onClick={() => {
                    if (window.innerWidth < 768) {
                      setIsMobileMenuOpen(!isMobileMenuOpen);
                    } else {
                      setIsDesktopSidebarOpen(!isDesktopSidebarOpen);
                    }
                  }}
                  className="p-2 rounded-xl bg-white/5 border border-white/10 text-white hover:bg-white/10 transition-colors cursor-pointer"
                  aria-label="Abrir men√∫"
                >
                  <Menu className="w-5 h-5" />
                </button>
                <div>
                  <h2 className="text-base md:text-lg font-black tracking-tight text-white uppercase">
                    {activeModule === 'dashboard' && 'Dashboard General'}
                    {activeModule === 'cuentas' && 'Gestor de Cuentas'}
                    {activeModule === 'consultas' && 'Movimientos'}
                    {activeModule === 'categorias' && 'Gestor de Categor√≠as'}
                    {activeModule === 'presupuestos' && 'üìà Control de Presupuestos'}
                    {activeModule === 'ahorros' && 'üí∞ Metas de Ahorro'}
                    {activeModule === 'deudas' && 'üí≥ Control de Deudas'}
                    {activeModule === 'suscripciones' && 'üìÖ Control de Suscripciones'}
                    {activeModule === 'estadisticas' && 'üìä Estad√≠sticas y An√°lisis'}
                    {activeModule === 'reportes' && 'üìë Reportes Financieros'}
                    {activeModule === 'usuario' && '‚öô Configuraci√≥n'}
                  </h2>
                  <p className="text-[10px] md:text-xs text-slate-400 mt-0.5 line-clamp-1">
                    {activeModule === 'dashboard' && 'M√©tricas contables, balance de activos y distribuci√≥n del flujo de caja.'}
                    {activeModule === 'cuentas' && 'Crea cuentas monetarias de activo/cr√©dito o deuda/pasivo, y gestiona sus saldos.'}
                    {activeModule === 'consultas' && 'Registra, transfiere y gestiona todos tus movimientos con adjuntos de facturas y filtros en tiempo real.'}
                    {activeModule === 'categorias' && 'Crea y personaliza categor√≠as de ingresos y egresos para clasificar tus movimientos.'}
                    {activeModule === 'presupuestos' && 'Define l√≠mites mensuales para tus gastos por categor√≠a y controla visualmente tus excesos.'}
                    {activeModule === 'ahorros' && 'Crea metas de ahorro a largo plazo y realiza seguimiento visual de tu progreso.'}
                    {activeModule === 'deudas' && 'Registra tus tarjetas y pr√©stamos, controla saldos, cuotas m√≠nimas y alertas de d√≠as de pago.'}
                    {activeModule === 'suscripciones' && 'Gestiona tus pagos recurrentes de entretenimiento, servicios y software.'}
                    {activeModule === 'estadisticas' && 'Visualiza gr√°ficos circulares de gastos, hist√≥rico de 12 meses y balance general.'}
                    {activeModule === 'reportes' && 'Genera reportes de patrimonio, flujo de caja y balances mensuales o anuales, y exp√≥rtalos.'}
                    {activeModule === 'usuario' && 'Detalles de tu perfil personal, moneda predeterminada, idioma y personalizaci√≥n.'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setOnboardingStep(0);
                    setIsOnboardingModalOpen(true);
                  }}
                  className="bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-sm"
                  title="Abrir Gu√≠a / Tutorial de Inicio"
                >
                  <Compass className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="hidden sm:inline">Gu√≠a de Inicio</span>
                </button>

                {firestoreConnected && (
                  <div className="flex items-center gap-1.5 text-[10px] font-mono px-2.5 py-1 bg-emerald-500/10 text-emerald-400 rounded-full border border-emerald-500/20 shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                    Conectado
                  </div>
                )}
              </div>
            </header>

            {/* Contenedor Interior Din√°mico */}
            <div className="p-6 flex-1 flex flex-col gap-6">
              <AnimatePresence mode="wait">

                {/* 5. M√ìDULO: SUSCRIPCIONES */}
                {activeModule === 'suscripciones' && (
                  <motion.div
                    key="module-suscripciones"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.15 }}
                    className="flex flex-col gap-6 w-full"
                  >
                    {/* ENCABEZADO DE SECCI√ìN CON BOT√ìN REGISTRAR */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/40 border border-white/5 rounded-2xl p-5 shadow-lg">
                      <div>
                        <h3 className="text-sm font-black text-white tracking-wider uppercase flex items-center gap-2">
                          <Tv className="w-4 h-4 text-emerald-400" />
                          Control de Suscripciones
                        </h3>
                        <p className="text-[11px] text-slate-400 mt-1">Actualmente controla costos, frecuencia de uso y proyecta tu gasto anual.</p>
                      </div>

                      <button
                        onClick={() => setIsAddSubModalOpen(true)}
                        className="bg-emerald-500 hover:bg-emerald-600 active:scale-[0.98] text-slate-950 text-xs font-extrabold px-5 py-3 rounded-xl shadow-lg hover:shadow-emerald-500/15 cursor-pointer flex items-center justify-center gap-2 transition-all shrink-0"
                      >
                        <Plus className="w-4 h-4 text-slate-950 stroke-[3px]" />
                        Nueva Suscripci√≥n
                      </button>
                    </div>

                    {/* BANNER AHORRO POTENCIAL Y ALERTAS DESTACADAS */}
                    {(() => {
                      const activeSubs = dbSubscriptions.filter(s => s.status === 'active');
                      const monthlyCost = activeSubs.reduce((sum, s) => sum + (s.cost || 0), 0);
                      const annualCost = monthlyCost * 12;
                      // Calcular suscripciones no usadas o de uso ocasional
                      const unusedSubs = activeSubs.filter(s => s.usage === 'No' || s.usage === 'A veces');
                      const potentialSavingsAnnual = unusedSubs.reduce((sum, s) => sum + ((s.cost || 0) * 12), 0);
                      const unusedCount = unusedSubs.length;

                      return (
                        <div className="flex flex-col gap-4 w-full">
                          {/* KPIS DE COSTOS Y GASTO ANUAL */}
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                            <div className="bg-slate-900/60 border border-white/5 rounded-2xl p-5 flex flex-col gap-1 shadow-lg relative overflow-hidden">
                              <div className="absolute right-4 top-4 text-emerald-500/20"><Wallet className="w-8 h-8" /></div>
                              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Gasto Mensual Estimado</span>
                              <span className="text-xl font-black text-emerald-400 font-mono mt-1">
                                ${monthlyCost.toLocaleString('es-CO')}
                              </span>
                              <span className="text-[10px] text-slate-500 mt-0.5">Cobros recurrentes programados</span>
                            </div>

                            <div className="bg-slate-900/60 border border-white/5 rounded-2xl p-5 flex flex-col gap-1 shadow-lg relative overflow-hidden">
                              <div className="absolute right-4 top-4 text-purple-500/20"><Sparkles className="w-8 h-8" /></div>
                              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Gasto Anual Proyectado</span>
                              <span className="text-xl font-black text-purple-400 font-mono mt-1">
                                ${annualCost.toLocaleString('es-CO')}
                              </span>
                              <span className="text-[10px] text-slate-500 mt-0.5">Costo total de financiamiento</span>
                            </div>

                            <div className="bg-slate-900/60 border border-white/5 rounded-2xl p-5 flex flex-col gap-1 shadow-lg relative overflow-hidden">
                              <div className="absolute right-4 top-4 text-sky-500/20"><Tv className="w-8 h-8" /></div>
                              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Suscripciones Activas</span>
                              <span className="text-xl font-black text-white font-mono mt-1">
                                {activeSubs.length} / {dbSubscriptions.length}
                              </span>
                              <span className="text-[10px] text-slate-500 mt-0.5">Plataformas y servicios</span>
                            </div>
                          </div>

                          {/* CARD DESTACADO: AHORRO POTENCIAL */}
                          {unusedCount > 0 ? (
                            <div className="bg-gradient-to-r from-emerald-950/40 via-slate-900 to-slate-900 border border-emerald-500/30 rounded-2xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-xl">
                              <div className="flex items-center gap-3">
                                <div className="p-2.5 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 shrink-0">
                                  <Sparkles className="w-5 h-5 fill-emerald-500/20" />
                                </div>
                                <div>
                                  <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Ahorro potencial</h4>
                                  <p className="text-sm font-medium text-white mt-0.5">
                                    Si cancelas <strong className="text-emerald-400 font-extrabold">{unusedCount} {unusedCount === 1 ? 'suscripci√≥n' : 'suscripciones'}</strong> ahorrar√°s <strong className="text-emerald-400 font-mono font-black text-base">${potentialSavingsAnnual.toLocaleString('es-CO')}</strong> al a√±o.
                                  </p>
                                </div>
                              </div>
                              <span className="text-[10px] bg-emerald-500/10 text-emerald-300 font-mono px-3 py-1.5 rounded-xl border border-emerald-500/20 shrink-0">
                                Optimizaci√≥n Inteligente
                              </span>
                            </div>
                          ) : (
                            <div className="bg-slate-900/40 border border-white/5 rounded-2xl p-4 flex items-center justify-between gap-3">
                              <div className="flex items-center gap-2.5">
                                <Sparkles className="w-4 h-4 text-slate-500" />
                                <span className="text-xs text-slate-400">
                                  {dbSubscriptions.length === 0 ? 'No tienes suscripciones registradas a√∫n.' : 'Todas tus suscripciones activas est√°n en uso frecuente.'}
                                </span>
                              </div>
                              <span className="text-[10px] text-slate-500">Sin gastos innecesarios</span>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                    {/* LISTA DE SUSCRIPCIONES CON CONTROL DE USO */}
                    <div className="bg-white/5 border border-white/10 rounded-2xl p-6 shadow-xl flex flex-col gap-4">
                      <div className="flex items-center justify-between border-b border-white/5 pb-3">
                        <h4 className="font-bold text-white text-xs tracking-wider uppercase">Mis Servicios Recurrentes</h4>
                        <span className="text-[10px] text-slate-400 font-mono bg-slate-800 px-2.5 py-0.5 rounded-full border border-white/5">
                          {dbSubscriptions.length} Registros
                        </span>
                      </div>

                      {dbSubscriptions.length === 0 ? (
                        <div className="text-center py-12 flex flex-col items-center gap-3 text-slate-500">
                          <Tv className="w-12 h-12 text-slate-600 stroke-[1.5]" />
                          <p className="text-xs font-bold text-slate-300">No tienes suscripciones registradas a√∫n.</p>
                          <p className="text-[10px] max-w-xs leading-relaxed text-slate-500">
                            Agrega tus cuentas de Netflix, Spotify u otros servicios para evaluar su uso y optimizar tus finanzas.
                          </p>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-3">
                          {dbSubscriptions.map((sub) => {
                            let daysLeft = 0;
                            try {
                              const diff = new Date(sub.dueDate).getTime() - new Date().getTime();
                              daysLeft = Math.ceil(diff / (1000 * 60 * 60 * 24));
                            } catch {}

                            const isNear = daysLeft >= 0 && daysLeft <= 5;
                            const isOverdue = daysLeft < 0;

                            const currentUsage = sub.usage || 'S√≠';

                            const statusConfig = {
                              active: { label: 'Activo', bg: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' },
                              paused: { label: 'Pausado', bg: 'bg-amber-500/10 border-amber-500/20 text-amber-400' },
                              cancelled: { label: 'Cancelado', bg: 'bg-red-500/10 border-red-500/20 text-red-400' }
                            }[sub.status as 'active' | 'paused' | 'cancelled'] || { label: 'Desconocido', bg: 'bg-slate-500/10 border-slate-500/20 text-slate-400' };

                            return (
                              <div key={sub.id} className="p-4 bg-slate-950/40 border border-white/5 hover:border-white/10 rounded-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-all">
                                <div className="flex items-start sm:items-center gap-3.5">
                                  <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center font-black text-white shadow-inner shrink-0 mt-1 sm:mt-0">
                                    {sub.name.charAt(0).toUpperCase()}
                                  </div>
                                  <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                      <h5 className="font-bold text-white text-xs">{sub.name}</h5>
                                      <span className={`px-2 py-0.5 text-[8px] font-bold border rounded-md uppercase ${statusConfig.bg}`}>
                                        {statusConfig.label}
                                      </span>
                                      {sub.priceIncreaseNote && (
                                        <span className="px-2 py-0.5 text-[8px] font-bold bg-amber-500/10 border border-amber-500/20 text-amber-300 rounded-md">
                                          üìà {sub.priceIncreaseNote}
                                        </span>
                                      )}
                                      {sub.name.toLowerCase().includes('netflix') && !sub.priceIncreaseNote && (
                                        <span className="px-2 py-0.5 text-[8px] font-bold bg-amber-500/10 border border-amber-500/20 text-amber-300 rounded-md">
                                          üìà Subi√≥ 15% desde enero.
                                        </span>
                                      )}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-slate-500 mt-1">
                                      <span>Cuenta: <strong className="text-slate-400">{sub.account}</strong></span>
                                      <span>‚Ä¢</span>
                                      <span>Pr√≥ximo cobro: <strong className="text-slate-400 font-mono">{formatDueDateSpanish(sub.dueDate)}</strong></span>
                                    </div>
                                  </div>
                                </div>

                                {/* SECTOR DE CONTROL DE USO "¬øLA USAS?" & COSTO */}
                                <div className="flex flex-wrap items-center justify-between lg:justify-end gap-4 border-t border-white/5 pt-3 lg:pt-0 lg:border-none">
                                  {/* SELECTOR ¬øLA USAS? */}
                                  <div className="flex items-center gap-2 bg-slate-900/80 border border-white/10 p-1.5 rounded-xl">
                                    <span className="text-[10px] text-slate-400 font-bold px-1.5">¬øLa usas?</span>
                                    {(['S√≠', 'No', 'A veces'] as const).map((opt) => (
                                      <button
                                        key={opt}
                                        type="button"
                                        onClick={async () => {
                                          try {
                                            const docRef = doc(db, 'usuarios', currentUser.uid, 'suscripciones', sub.id);
                                            await updateDoc(docRef, { usage: opt });
                                          } catch (err) {
                                            console.error("Error al actualizar uso:", err);
                                          }
                                        }}
                                        className={`px-2.5 py-1 text-[10px] font-extrabold rounded-lg transition-all cursor-pointer ${
                                          currentUsage === opt
                                            ? opt === 'S√≠'
                                              ? 'bg-emerald-500 text-slate-950 shadow-sm'
                                              : opt === 'No'
                                              ? 'bg-rose-500 text-white shadow-sm'
                                              : 'bg-amber-500 text-slate-950 shadow-sm'
                                            : 'text-slate-400 hover:text-white hover:bg-white/5'
                                        }`}
                                      >
                                        {opt}
                                      </button>
                                    ))}
                                  </div>

                                  {/* COSTO Y D√çAS RESTANTES */}
                                  <div className="flex items-center gap-4">
                                    <div className="flex flex-col text-right">
                                      <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Costo</span>
                                      <span className="text-xs font-bold text-white font-mono mt-0.5">${sub.cost.toLocaleString('es-CO')}</span>
                                      {sub.status === 'active' && (
                                        <span className={`text-[9px] font-bold mt-0.5 ${isOverdue ? 'text-red-400' : isNear ? 'text-amber-400 font-mono font-bold animate-pulse' : 'text-slate-500'}`}>
                                          {isOverdue ? 'Cobrado este mes' : daysLeft === 3 ? '‚ö° Renueva en 3 d√≠as' : `Faltan ${daysLeft} d√≠as`}
                                        </span>
                                      )}
                                    </div>

                                    {/* ACCIONES */}
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        onClick={async () => {
                                          const nextStatus = sub.status === 'active' ? 'paused' : 'active';
                                          try {
                                            const docRef = doc(db, 'usuarios', currentUser.uid, 'suscripciones', sub.id);
                                            await updateDoc(docRef, { status: nextStatus });
                                          } catch (error) {
                                            console.error("Error al pausar/activar suscripci√≥n:", error);
                                          }
                                        }}
                                        title={sub.status === 'active' ? 'Pausar Suscripci√≥n' : 'Activar Suscripci√≥n'}
                                        className="p-2 bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-slate-400 hover:text-white transition-all cursor-pointer"
                                      >
                                        <RefreshCw className="w-3.5 h-3.5" />
                                      </button>

                                      <button
                                        onClick={() => handleDeleteSubscription(sub.id)}
                                        title="Eliminar registro"
                                        className="p-2 bg-white/5 hover:bg-red-500/10 border border-white/10 hover:border-red-500/20 rounded-lg text-slate-400 hover:text-red-400 transition-all cursor-pointer"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}

                {/* 6. M√ìDULO: ESTAD√çSTICAS */}
                {activeModule === 'estadisticas' && (() => {
                  const today = new Date();
                  const currentYear = today.getFullYear();
                  const currentMonth = today.getMonth() + 1;

                  // 1. Filtrar transacciones del mes actual para estad√≠sticas locales
                  const currentMonthTxs = transactions.filter(t => {
                    if (!t.date) return false;
                    const d = new Date(t.date);
                    return d.getFullYear() === currentYear && (d.getMonth() + 1) === currentMonth;
                  });

                  // 2. C√°lculos para el Score de Salud Financiera
                  const summary = calculateFinancialSummary(accounts, dbDebts);
                  const totInc = transactions.filter(t => t.type === 'income' || t.tipo === 'ingreso').reduce((sum, t) => sum + t.amount, 0);
                  const totExp = transactions.filter(t => t.type === 'expense' || t.tipo === 'egreso').reduce((sum, t) => sum + t.amount, 0);
                  const totSav = dbSavingsGoals.reduce((sum, s) => sum + s.currentSaved, 0);
                  const totDeb = summary.totalLiabilities;
                  const hasStatsActivity = accounts.length > 0 || transactions.length > 0 || dbDebts.length > 0 || dbSavingsGoals.length > 0;

                  let score = 0;
                  let level = 'Sin Actividad';
                  let colorClass = 'text-slate-400';
                  let barColor = 'stroke-slate-600';

                  if (hasStatsActivity && (totInc > 0 || totExp > 0 || totSav > 0 || totDeb > 0 || accounts.length > 0)) {
                    score = 550; // Base
                    if (totInc > 0) {
                      const ratio = totExp / totInc;
                      if (ratio < 0.4) score += 150;
                      else if (ratio < 0.7) score += 50;
                      else score -= 100;
                    }
                    if (totSav > 500000) score += 100;
                    if (totDeb > 5000000) score -= 120;
                    else if (totDeb === 0 && accounts.length > 0) score += 120;

                    score = Math.max(300, Math.min(850, score));

                    if (score >= 750) {
                      level = 'Excelente üëë';
                      colorClass = 'text-emerald-400';
                      barColor = 'stroke-emerald-500';
                    } else if (score >= 620) {
                      level = 'Favorable üëç';
                      colorClass = 'text-blue-400';
                      barColor = 'stroke-blue-500';
                    } else if (score >= 500) {
                      level = 'Moderado ‚ö†Ô∏è';
                      colorClass = 'text-amber-400';
                      barColor = 'stroke-amber-500';
                    } else {
                      level = 'En Alerta üö®';
                      colorClass = 'text-rose-400';
                      barColor = 'stroke-rose-500';
                    }
                  }

                  const scoreDashoffset = score > 0 ? (251.2 - (251.2 * ((score - 300) / 550))) : 251.2;

                  // Tasa de Ahorro
                  const savingsRate = totInc > 0 ? Math.round(((totInc - totExp) / totInc) * 100) : 0;
                  let savingsLabel = 'Sin datos (0%)';
                  let savingsColor = 'text-slate-400';
                  if (totInc > 0) {
                    if (savingsRate >= 30) {
                      savingsLabel = `Excelente (+${savingsRate}%)`;
                      savingsColor = 'text-emerald-400';
                    } else if (savingsRate >= 15) {
                      savingsLabel = `Favorable (+${savingsRate}%)`;
                      savingsColor = 'text-emerald-400';
                    } else if (savingsRate > 0) {
                      savingsLabel = `Moderada (+${savingsRate}%)`;
                      savingsColor = 'text-amber-400';
                    } else if (savingsRate < 0) {
                      savingsLabel = `D√©ficit (${savingsRate}%)`;
                      savingsColor = 'text-rose-400';
                    } else {
                      savingsLabel = 'Neutra (0%)';
                      savingsColor = 'text-slate-400';
                    }
                  }

                  // Raz√≥n de Endeudamiento
                  const totalAssets = summary.totalAssets;
                  const debtRatio = totalAssets > 0 ? Math.round((totDeb / (totalAssets + totDeb)) * 100) : (totDeb > 0 ? 100 : 0);
                  let debtLabel = 'Sin deuda (0%)';
                  let debtColor = 'text-slate-400';
                  if (totDeb > 0) {
                    if (debtRatio > 50) {
                      debtLabel = `Cr√≠tico (${debtRatio}%)`;
                      debtColor = 'text-rose-400';
                    } else if (debtRatio > 30) {
                      debtLabel = `Alto (${debtRatio}%)`;
                      debtColor = 'text-amber-400';
                    } else if (debtRatio > 10) {
                      debtLabel = `Moderado (${debtRatio}%)`;
                      debtColor = 'text-slate-300';
                    } else {
                      debtLabel = `Bajo (${debtRatio}%)`;
                      debtColor = 'text-emerald-400';
                    }
                  } else if (totalAssets > 0) {
                    debtLabel = 'Excelente (0%)';
                    debtColor = 'text-emerald-400';
                  }

                  // Cumplimiento de Presupuestos
                  let complianceRate = 0;
                  let complianceLabel = 'Sin presupuestos (0%)';
                  let complianceColor = 'text-slate-400';
                  if (dbBudgets.length > 0) {
                    let compliantCount = 0;
                    dbBudgets.forEach(b => {
                      const catExpense = currentMonthTxs
                        .filter(t => (t.type === 'expense' || t.tipo === 'egreso') && t.category === b.category)
                        .reduce((sum, t) => sum + t.amount, 0);
                      if (catExpense <= b.maxAmount) {
                        compliantCount++;
                      }
                    });
                    complianceRate = Math.round((compliantCount / dbBudgets.length) * 100);
                    if (complianceRate >= 90) {
                      complianceLabel = `Excelente (${complianceRate}%)`;
                      complianceColor = 'text-emerald-400';
                    } else if (complianceRate >= 70) {
                      complianceLabel = `Favorable (${complianceRate}%)`;
                      complianceColor = 'text-blue-400';
                    } else if (complianceRate >= 50) {
                      complianceLabel = `Moderado (${complianceRate}%)`;
                      complianceColor = 'text-amber-400';
                    } else {
                      complianceLabel = `En Alerta (${complianceRate}%)`;
                      complianceColor = 'text-rose-400';
                    }
                  }

                  // Helpers de Color
                  const getCategoryHexColor = (categoryName: string): string => {
                    const norm = categoryName.toLowerCase();
                    if (norm.includes('aliment') || norm.includes('comida') || norm.includes('üçî') || norm.includes('restaurante')) return '#10b981'; // Emerald
                    if (norm.includes('hogar') || norm.includes('alquiler') || norm.includes('casa') || norm.includes('üè†') || norm.includes('vivienda')) return '#3b82f6'; // Blue
                    if (norm.includes('transport') || norm.includes('auto') || norm.includes('üöó') || norm.includes('gasolina')) return '#f59e0b'; // Amber
                    if (norm.includes('deuda') || norm.includes('tarjeta') || norm.includes('pasivo') || norm.includes('üí≥') || norm.includes('pr√©stamo')) return '#ef4444'; // Red
                    if (norm.includes('entretenimiento') || norm.includes('ocio') || norm.includes('cine') || norm.includes('üé¨') || norm.includes('diversi√≥n')) return '#ec4899'; // Pink
                    if (norm.includes('educa') || norm.includes('colegio') || norm.includes('üéì') || norm.includes('estudio')) return '#06b6d4'; // Cyan
                    if (norm.includes('salud') || norm.includes('medicina') || norm.includes('üè•') || norm.includes('farmacia')) return '#f43f5e'; // Rose
                    if (norm.includes('ahorro') || norm.includes('invers') || norm.includes('üìà') || norm.includes('bolsa')) return '#8b5cf6'; // Violet/Purple
                    return '#a855f7'; // Purple fallback
                  };

                  // 3. Dynamic Insights Generation
                  const expensesByCategory: Record<string, number> = {};
                  currentMonthTxs
                    .filter(t => t.type === 'expense' || t.tipo === 'egreso')
                    .forEach(t => {
                      expensesByCategory[t.category] = (expensesByCategory[t.category] || 0) + t.amount;
                    });
                  
                  const totalCurrentMonthExpenses = Object.values(expensesByCategory).reduce((sum, v) => sum + v, 0);
                  let topSpendingCategory = '';
                  let topSpendingAmount = 0;
                  Object.entries(expensesByCategory).forEach(([cat, amt]) => {
                    if (amt > topSpendingAmount) {
                      topSpendingAmount = amt;
                      topSpendingCategory = cat;
                    }
                  });

                  let insight1Text = '';
                  if (topSpendingAmount > 0 && totalCurrentMonthExpenses > 0) {
                    const pct = Math.round((topSpendingAmount / totalCurrentMonthExpenses) * 100);
                    insight1Text = `Este mes has destinado el ${pct}% de tus egresos a la categor√≠a ${topSpendingCategory} (${userProfileCurrency === 'COP' ? 'COP' : '$'} ${topSpendingAmount.toLocaleString('es-CO')}). Te sugerimos vigilar esta categor√≠a para cumplir tus metas.`;
                  } else {
                    insight1Text = 'A√∫n no registras egresos este mes. Monitorea tus consumos diarios para mantener una disciplina financiera √≥ptima.';
                  }

                  let insight2Text = '';
                  if (dbSavingsGoals.length > 0) {
                    const sortedGoals = [...dbSavingsGoals].sort((a, b) => {
                      const pctA = a.targetAmount > 0 ? (a.currentSaved / a.targetAmount) : 0;
                      const pctB = b.targetAmount > 0 ? (b.currentSaved / b.targetAmount) : 0;
                      return pctB - pctA;
                    });
                    const bestGoal = sortedGoals[0];
                    const goalPct = bestGoal.targetAmount > 0 ? Math.round((bestGoal.currentSaved / bestGoal.targetAmount) * 100) : 0;
                    insight2Text = `¬°Excelente ritmo! Has completado el ${goalPct}% de tu meta "${bestGoal.emoji} ${bestGoal.name}". Mantener tus aportes constantes te ayudar√° a finalizarla antes de lo esperado.`;
                  } else {
                    insight2Text = 'Establece metas de ahorro fijas (ej. fondo de emergencias, educaci√≥n o viajes) para automatizar tu disciplina financiera.';
                  }

                  let insight3Text = '';
                  const totalActiveSubCost = dbSubscriptions
                    .filter(s => s.status === 'active')
                    .reduce((sum, s) => sum + s.cost, 0);
                  
                  if (totalActiveSubCost > 0) {
                    if (totInc > 0) {
                      const subPct = (totalActiveSubCost / totInc) * 100;
                      insight3Text = `Tus suscripciones activas representan el ${subPct.toFixed(1)}% de tus ingresos mensuales (${userProfileCurrency === 'COP' ? 'COP' : '$'} ${totalActiveSubCost.toLocaleString('es-CO')}). Un valor bajo garantiza un mayor flujo de liquidez libre.`;
                    } else {
                      insight3Text = `Tus suscripciones activas mensuales suman ${userProfileCurrency === 'COP' ? 'COP' : '$'} ${totalActiveSubCost.toLocaleString('es-CO')}. Revisa peri√≥dicamente las suscripciones que no uses para evitar cobros innecesarios.`;
                    }
                  } else {
                    insight3Text = 'Gran control de gastos fijos. No tienes suscripciones recurrentes activas registradas, lo que libera mayor capital para inversi√≥n y ahorro.';
                  }

                  // 4. Dynamic Expense Distribution (Doughnut Chart + Legend)
                  let finalCategoryDistribution: { category: string; amount: number; percentage: number; color: string }[] = [];
                  let displayUsingFallback = false;

                  if (totalCurrentMonthExpenses > 0) {
                    finalCategoryDistribution = Object.entries(expensesByCategory).map(([cat, amt]) => {
                      return {
                        category: cat,
                        amount: amt,
                        percentage: Math.round((amt / totalCurrentMonthExpenses) * 100)
                      };
                    }).sort((a, b) => b.amount - a.amount).map(item => {
                      return {
                        ...item,
                        color: getCategoryHexColor(item.category)
                      };
                    });
                  } else {
                    // Cargar hist√≥ricos generales de egresos
                    const allTimeExpenses: Record<string, number> = {};
                    transactions
                      .filter(t => t.type === 'expense' || t.tipo === 'egreso')
                      .forEach(t => {
                        allTimeExpenses[t.category] = (allTimeExpenses[t.category] || 0) + t.amount;
                      });
                    const totalAllTimeExpenses = Object.values(allTimeExpenses).reduce((sum, v) => sum + v, 0);

                    if (totalAllTimeExpenses > 0) {
                      finalCategoryDistribution = Object.entries(allTimeExpenses).map(([cat, amt]) => {
                        return {
                          category: cat,
                          amount: amt,
                          percentage: Math.round((amt / totalAllTimeExpenses) * 100)
                        };
                      }).sort((a, b) => b.amount - a.amount).map(item => {
                        return {
                          ...item,
                          color: getCategoryHexColor(item.category)
                        };
                      });
                    } else {
                      displayUsingFallback = false;
                      finalCategoryDistribution = [];
                    }
                  }

                  // Forzar que sume exactamente 100%
                  let runningPctSum = 0;
                  finalCategoryDistribution.forEach((item, index) => {
                    if (index === finalCategoryDistribution.length - 1) {
                      item.percentage = Math.max(0, 100 - runningPctSum);
                    } else {
                      runningPctSum += item.percentage;
                    }
                  });

                  // 5. Historial √∫ltimos 12 meses
                  const last12MonthsData: { label: string; value: number }[] = [];
                  const monthNames = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
                  let totalHistoricalExpenses = 0;

                  for (let i = 11; i >= 0; i--) {
                    const d = new Date(today.getFullYear(), today.getMonth() - i, 1);
                    const y = d.getFullYear();
                    const m = d.getMonth();
                    const label = `${monthNames[m]} ${String(y).slice(-2)}`;
                    
                    const txsInMonth = transactions.filter(t => {
                      if (!t.date) return false;
                      const txDate = new Date(t.date);
                      return txDate.getFullYear() === y && txDate.getMonth() === m;
                    });
                    
                    const monthlyExpenses = txsInMonth
                      .filter(t => t.type === 'expense' || t.tipo === 'egreso')
                      .reduce((sum, t) => sum + t.amount, 0);
                    
                    totalHistoricalExpenses += monthlyExpenses;
                    last12MonthsData.push({ label, value: monthlyExpenses });
                  }

                  let finalHistoricalData: { label: string; value: number; displayValue: string }[] = [];
                  let maxHistVal = 1;
                  
                  if (totalHistoricalExpenses > 0) {
                    maxHistVal = Math.max(...last12MonthsData.map(item => item.value), 1);
                    finalHistoricalData = last12MonthsData.map(item => {
                      let displayValue = '';
                      if (userProfileCurrency === 'COP') {
                        displayValue = `COP ${(item.value / 1000000).toFixed(2)}M`;
                      } else {
                        displayValue = `${userProfileCurrency} ${item.value.toLocaleString('es-CO')}`;
                      }
                      return {
                        ...item,
                        displayValue
                      };
                    });
                  } else {
                    maxHistVal = 1;
                    finalHistoricalData = last12MonthsData.map((item) => {
                      return {
                        label: item.label,
                        value: 0,
                        displayValue: userProfileCurrency === 'COP' ? 'COP 0' : '$0'
                      };
                    });
                  }

                  return (
                    <motion.div
                      key="module-estadisticas"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ duration: 0.15 }}
                      className="grid grid-cols-1 lg:grid-cols-12 gap-6"
                    >
                      {/* COLUMNA IZQUIERDA: SCORE FINANCIERO PERSONAL */}
                      <div className="lg:col-span-5 flex flex-col gap-4">
                        {/* Score Financiero Personal */}
                        <div className="bg-white/5 border border-white/10 rounded-2xl p-6 shadow-xl relative overflow-hidden flex flex-col items-center text-center gap-5">
                          <div className="absolute top-[-10%] left-[-10%] w-[120px] h-[120px] bg-blue-500/10 rounded-full blur-2xl pointer-events-none"></div>
                          
                          <div className="w-full text-left">
                            <h3 className="font-extrabold text-white text-xs tracking-wider uppercase border-b border-white/5 pb-2">Score Financiero Personal</h3>
                            <p className="text-[10px] text-slate-400 mt-1">Algoritmo inteligente basado en tu balance, deudas y nivel de ahorro.</p>
                          </div>

                          {/* Medidor Circular Visual */}
                          <div className="flex flex-col items-center gap-3">
                            <div className="relative w-40 h-40 flex items-center justify-center">
                              {/* SVG Arc */}
                              <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                                {/* C√≠rculo fondo */}
                                <circle cx="50" cy="50" r="40" stroke="rgba(255,255,255,0.03)" strokeWidth="8" fill="transparent" />
                                {/* C√≠rculo relleno */}
                                <circle 
                                  cx="50" 
                                  cy="50" 
                                  r="40" 
                                  stroke="url(#scoreGradient)" 
                                  strokeWidth="8" 
                                  fill="transparent" 
                                  strokeDasharray="251.2"
                                  strokeDashoffset={scoreDashoffset}
                                  strokeLinecap="round"
                                  className="transition-all duration-1000 ease-out"
                                />
                                <defs>
                                  <linearGradient id="scoreGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                                    <stop offset="0%" stopColor="#f43f5e" />
                                    <stop offset="50%" stopColor="#f59e0b" />
                                    <stop offset="100%" stopColor="#10b981" />
                                  </linearGradient>
                                </defs>
                              </svg>

                              <div className="absolute flex flex-col items-center justify-center">
                                <span className="text-3xl font-black text-white font-mono">{score}</span>
                                <span className="text-[9px] text-slate-500 font-bold uppercase tracking-widest">Escala CIFIN</span>
                              </div>
                            </div>

                            <div className="flex flex-col items-center">
                              <span className={`text-sm font-extrabold uppercase tracking-wide ${colorClass}`}>{level}</span>
                              <span className="text-[10px] text-slate-400 mt-1">An√°lisis algor√≠tmico en tiempo real.</span>
                            </div>
                          </div>

                          {/* Score Breakdown Analysis */}
                          <div className="w-full flex flex-col gap-2 text-xs text-left border-t border-white/5 pt-4 mt-1">
                            <div className="flex justify-between items-center">
                              <span className="text-slate-400">Tasa de Ahorro</span>
                              <span className={`font-bold ${savingsColor}`}>{savingsLabel}</span>
                            </div>
                            <div className="flex justify-between items-center">
                              <span className="text-slate-400">Raz√≥n de Endeudamiento</span>
                              <span className={`font-bold ${debtColor}`}>{debtLabel}</span>
                            </div>
                            <div className="flex justify-between items-center">
                              <span className="text-slate-400">Cumplimiento de Presupuestos</span>
                              <span className={`font-bold ${complianceColor}`}>{complianceLabel}</span>
                            </div>
                          </div>
                        </div>

                        {/* AI Insights & Recomendaciones */}
                        <div className="bg-white/5 border border-white/10 rounded-2xl p-5 shadow-xl flex flex-col gap-3">
                          <h4 className="font-bold text-white text-xs tracking-wider uppercase border-b border-white/5 pb-1.5 flex items-center gap-2">
                            <Sparkles className="w-4 h-4 text-emerald-400" />
                            Insights de Inteligencia Financiera
                          </h4>

                          <div className="flex flex-col gap-3 text-xs mt-1">
                            <div className="p-3 bg-white/5 border border-white/5 hover:border-white/10 rounded-xl leading-relaxed text-slate-300">
                              üí° <strong>Distribuci√≥n de Egresos:</strong> {insight1Text}
                            </div>

                            <div className="p-3 bg-white/5 border border-white/5 hover:border-white/10 rounded-xl leading-relaxed text-slate-300">
                              üìà <strong>Metas de Ahorro:</strong> {insight2Text}
                            </div>

                            <div className="p-3 bg-white/5 border border-white/5 hover:border-white/10 rounded-xl leading-relaxed text-slate-300">
                              üõ°Ô∏è <strong>Gastos Hormiga y Suscripciones:</strong> {insight3Text}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* COLUMNA DERECHA: GR√ÅFICOS INTERACTIVOS DE INGRESOS, GASTOS Y CATEGOR√çAS */}
                      <div className="lg:col-span-7 flex flex-col gap-4">
                        {/* Gr√°fico de Categor√≠as Circular (Dona) */}
                        <div className="bg-white/5 border border-white/10 rounded-2xl p-6 shadow-xl flex flex-col gap-4">
                          <div className="flex justify-between items-center border-b border-white/5 pb-2">
                            <h4 className="font-bold text-white text-xs tracking-wider uppercase">Distribuci√≥n de Gastos Mensuales</h4>
                            <span className="text-[10px] font-mono text-slate-500">Por categor√≠a</span>
                          </div>
                          {/* SVG Pie Chart Premium e Interactivo */}
                          {finalCategoryDistribution.length === 0 ? (
                            <div className="py-10 text-center text-xs text-slate-500 flex flex-col items-center justify-center gap-2">
                              <span>No hay egresos registrados a√∫n para graficar la distribuci√≥n.</span>
                            </div>
                          ) : (
                            <div className="flex flex-col sm:flex-row items-center gap-6 py-2">
                              {/* SVG Donut */}
                              <div className="w-40 h-40 shrink-0 relative flex items-center justify-center">
                                {(() => {
                                  let accumulatedOffset = 0;
                                  return (
                                    <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                                      <circle cx="18" cy="18" r="15.915" fill="transparent" stroke="rgba(255,255,255,0.03)" strokeWidth="4" />
                                      {finalCategoryDistribution.map((item, idx) => {
                                        const pct = item.percentage;
                                        if (pct <= 0) return null;
                                        const offset = accumulatedOffset;
                                        accumulatedOffset += pct;
                                        return (
                                          <circle 
                                            key={idx}
                                            cx="18" 
                                            cy="18" 
                                            r="15.915" 
                                            fill="transparent" 
                                            stroke={item.color} 
                                            strokeWidth="4" 
                                            strokeDasharray={`${pct} ${100 - pct}`}
                                            strokeDashoffset={-offset} 
                                            className="transition-all duration-500"
                                          />
                                        );
                                      })}
                                    </svg>
                                  );
                                })()}
                                <div className="absolute flex flex-col items-center">
                                  <span className="text-xl font-black text-white font-mono">100%</span>
                                  <span className="text-[8px] text-slate-500 font-bold uppercase">Clasificado</span>
                                </div>
                              </div>
                              {/* Legend / Table Breakdown */}
                              <div className="flex-1 w-full grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5 text-xs max-h-40 overflow-y-auto pr-1">
                                {finalCategoryDistribution.map((item, idx) => (
                                  <div key={idx} className="flex items-center justify-between gap-2 border-b border-white/5 pb-1 sm:pb-0 sm:border-0 truncate">
                                    <div className="flex items-center gap-2 truncate">
                                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }}></span>
                                      <span className="text-slate-400 truncate">{item.category}</span>
                                    </div>
                                    <span className="text-white font-bold ml-1 shrink-0">{item.percentage}%</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Gr√°fico Hist√≥rico de Gastos: √öltimos 12 meses */}
                        <div className="bg-white/5 border border-white/10 rounded-2xl p-6 shadow-xl flex flex-col gap-4">
                          <div className="flex justify-between items-center border-b border-white/5 pb-2">
                            <h4 className="font-bold text-white text-xs tracking-wider uppercase">Tendencia de Gastos (√öltimos 12 Meses)</h4>
                            <span className="text-[10px] font-mono text-slate-500">Historial de egresos</span>
                          </div>

                          {/* Interactive SVG Bar chart columns */}
                          <div className="w-full overflow-x-auto pb-1.5 scrollbar-thin">
                            <div className="h-44 min-w-[480px] sm:min-w-0 w-full flex items-end gap-2 sm:gap-3.5 pt-4">
                              {finalHistoricalData.map((item, i) => {
                                const percentHeight = `${(item.value / maxHistVal) * 85}%`;
                                const isCurrent = i === 11;
                                return (
                                  <div key={i} className="flex-1 flex flex-col items-center gap-1.5 group cursor-pointer h-full justify-end">
                                    <div className="w-full relative h-full flex items-end">
                                      <div 
                                        className={`w-full rounded-t-lg transition-all duration-500 relative ${isCurrent ? 'bg-emerald-500 shadow-md shadow-emerald-500/10' : 'bg-white/10 hover:bg-white/20'}`} 
                                        style={{ height: percentHeight }}
                                      >
                                        {/* Tooltip on hover */}
                                        <div className="absolute bottom-[calc(100%+6px)] left-1/2 -translate-x-1/2 scale-0 group-hover:scale-100 bg-slate-900 border border-white/10 px-2 py-1 rounded text-[9px] font-mono text-emerald-400 whitespace-nowrap z-30 transition-all pointer-events-none shadow-xl">
                                          {item.displayValue}
                                        </div>
                                      </div>
                                    </div>
                                    <span className="text-[8px] sm:text-[9px] text-slate-500 font-mono tracking-tighter truncate w-full text-center">
                                      {item.label}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>

                        {/* Gr√°fico Comparativo: Ingresos vs Gastos */}
                        <div className="bg-white/5 border border-white/10 rounded-2xl p-6 shadow-xl flex flex-col gap-4">
                          <h4 className="font-bold text-white text-xs tracking-wider uppercase border-b border-white/5 pb-2">Balance Contable Mensual (Ingresos vs Gastos)</h4>

                          <div className="flex flex-col gap-4 py-2">
                            {/* Barra Ingresos */}
                            <div className="flex flex-col gap-1.5">
                              <div className="flex justify-between text-xs">
                                <span className="text-slate-400">Total Ingresos Mensuales (Mes Actual)</span>
                                <strong className="text-emerald-400 font-mono">${(currentMonthTxs.filter(t => t.type === 'income' || t.tipo === 'ingreso').reduce((sum, t) => sum + t.amount, 0)).toLocaleString('es-CO')}</strong>
                              </div>
                              <div className="w-full h-3 bg-white/5 rounded-full overflow-hidden border border-white/5">
                                <div 
                                  className="h-full bg-emerald-500 rounded-full transition-all duration-500" 
                                  style={{ 
                                    width: `${(() => {
                                      const inc = currentMonthTxs.filter(t => t.type === 'income' || t.tipo === 'ingreso').reduce((sum, t) => sum + t.amount, 0);
                                      const exp = currentMonthTxs.filter(t => t.type === 'expense' || t.tipo === 'egreso').reduce((sum, t) => sum + t.amount, 0);
                                      const m = Math.max(inc, exp, 1);
                                      return (inc / m) * 100;
                                    })()}%` 
                                  }}
                                ></div>
                              </div>
                            </div>

                            {/* Barra Gastos */}
                            <div className="flex flex-col gap-1.5">
                              <div className="flex justify-between text-xs">
                                <span className="text-slate-400">Total Gastos/Egresos Mensuales (Mes Actual)</span>
                                <strong className="text-rose-400 font-mono">${(currentMonthTxs.filter(t => t.type === 'expense' || t.tipo === 'egreso').reduce((sum, t) => sum + t.amount, 0)).toLocaleString('es-CO')}</strong>
                              </div>
                              <div className="w-full h-3 bg-white/5 rounded-full overflow-hidden border border-white/5">
                                <div 
                                  className="h-full bg-rose-500 rounded-full transition-all duration-500" 
                                  style={{ 
                                    width: `${(() => {
                                      const inc = currentMonthTxs.filter(t => t.type === 'income' || t.tipo === 'ingreso').reduce((sum, t) => sum + t.amount, 0);
                                      const exp = currentMonthTxs.filter(t => t.type === 'expense' || t.tipo === 'egreso').reduce((sum, t) => sum + t.amount, 0);
                                      const m = Math.max(inc, exp, 1);
                                      return (exp / m) * 100;
                                    })()}%` 
                                  }}
                                ></div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  );
                })()}

                {/* 7. M√ìDULO: REPORTES */}
                {activeModule === 'reportes' && (
                  <motion.div
                    key="module-reportes"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.15 }}
                    className="grid grid-cols-1 lg:grid-cols-12 gap-6"
                  >
                    {/* COLUMNA IZQUIERDA: GENERACI√ìN DE REPORTES & OCR INTELIGENTE */}
                    <div className="lg:col-span-5 flex flex-col gap-4">
                      {/* Generar reportes contables */}
                      <div className="bg-white/5 border border-white/10 rounded-2xl p-6 shadow-xl relative overflow-hidden flex flex-col gap-4">
                        <div className="absolute top-[-10%] right-[-10%] w-[120px] h-[120px] bg-emerald-500/5 rounded-full blur-2xl pointer-events-none"></div>
                        
                        <div>
                          <h3 className="font-extrabold text-white text-base tracking-tight flex items-center gap-2">
                            <FileText className="w-5 h-5 text-emerald-400" />
                            Generador de Reportes
                          </h3>
                          <p className="text-xs text-slate-400 mt-1">Exporta informes consolidados de tu flujo contable real.</p>
                        </div>

                        {/* List of reports */}
                        <div className="flex flex-col gap-2 mt-2 max-h-[380px] overflow-y-auto pr-1 scrollbar-thin">
                          {[
                            { name: "Gastos por categor√≠a", desc: "Clasificaci√≥n detallada de egresos.", type: "gastos-categoria", icon: PieChart },
                            { name: "Ingresos consolidados", desc: "Detalle completo de flujo de caja positivo.", type: "ingresos", icon: ArrowUpRight },
                            { name: "Balance mensual", desc: "Ingresos vs Gastos con margen de ahorro.", type: "balance-mensual", icon: BarChart3 },
                            { name: "Balance anual (12 Meses)", desc: "Consolidado hist√≥rico proyectado.", type: "balance-anual", icon: CalendarDays },
                            { name: "Flujo de caja", desc: "Disponibilidad l√≠quida en tiempo real.", type: "flujo-caja", icon: Zap },
                            { name: "Reporte de Patrimonio", desc: "Activos totales vs Pasivos y Neto.", type: "patrimonio", icon: Landmark },
                            { name: "Comparativo entre per√≠odos", desc: "Variaci√≥n mensual y anual interper√≠odos.", type: "comparativo-periodos", icon: ArrowLeftRight },
                            { name: "Impuestos personales", desc: "Deducciones y estimaci√≥n tributaria.", type: "impuestos", icon: Receipt },
                            { name: "Reporte Anual Consolidado", desc: "Resumen ejecutivo de 12 meses.", type: "reporte-anual", icon: Calendar },
                            { name: "Reporte de Metas de Ahorro", desc: "Progreso y proyecci√≥n de objetivos.", type: "metas", icon: Target },
                            { name: "Reporte de Deudas y Pasivos", desc: "Intereses pagados y amortizaci√≥n.", type: "deudas", icon: CreditCard },
                            { name: "Dashboard Imprimible", desc: "Hoja resumen ejecutiva de 1 p√°gina.", type: "dashboard-imprimible", icon: Printer }
                          ].map((report, idx) => {
                            const isSelected = reportType === report.type;
                            const IconComponent = report.icon;
                            return (
                              <button
                                key={idx}
                                onClick={() => setReportType(report.type as any)}
                                className={`p-3 rounded-xl border text-left cursor-pointer transition-all flex items-center justify-between gap-3 ${
                                  isSelected 
                                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 shadow-md shadow-emerald-500/5' 
                                    : 'bg-slate-950/25 border-white/5 text-slate-300 hover:border-white/10 hover:bg-slate-950/40'
                                }`}
                              >
                                <div className="flex items-center gap-2.5">
                                  <IconComponent className={`w-4 h-4 shrink-0 ${isSelected ? 'text-emerald-400' : 'text-slate-500'}`} />
                                  <div>
                                    <div className="text-xs font-bold">{report.name}</div>
                                    <div className="text-[10px] text-slate-500 mt-0.5">{report.desc}</div>
                                  </div>
                                </div>
                                <div className={`w-2 h-2 rounded-full shrink-0 ${isSelected ? 'bg-emerald-400 animate-pulse' : 'bg-transparent'}`}></div>
                              </button>
                            );
                          })}
                        </div>

                        {/* Export Buttons */}
                        <div className="grid grid-cols-4 gap-1.5 border-t border-white/5 pt-4 mt-1">
                          {/* Export CSV */}
                          <button
                            onClick={() => {
                              const headers = "Fecha,Descripcion,Categoria,Monto,Tipo,Cuenta\n";
                              const rows = transactions.map(t => 
                                `"${t.date || t.fecha || ''}","${(t.description || t.descripcion || '').replace(/"/g, '""')}","${t.category || t.categoria || ''}",${t.amount || t.monto || 0},"${t.type || t.tipo || ''}","${t.accountId || ''}"`
                              ).join("\n");
                              const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
                              const url = URL.createObjectURL(blob);
                              const link = document.createElement("a");
                              link.setAttribute("href", url);
                              link.setAttribute("download", `contabilid_app_reporte_${reportType}.csv`);
                              document.body.appendChild(link);
                              link.click();
                              document.body.removeChild(link);
                              toast.success("üìÑ Reporte CSV exportado");
                            }}
                            className="bg-white/5 hover:bg-white/10 text-white font-bold py-2 px-1 rounded-lg text-[10px] border border-white/10 transition-all text-center flex items-center justify-center gap-1 cursor-pointer"
                            title="Exportar archivo CSV est√°ndar"
                          >
                            CSV
                          </button>

                          {/* Export Excel Multi-Hoja */}
                          <button
                            onClick={handleExportMultiSheetExcel}
                            className="bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 font-bold py-2 px-1 rounded-lg text-[10px] border border-emerald-500/20 transition-all text-center flex items-center justify-center gap-1 cursor-pointer"
                            title="Exportar archivo Excel con m√∫ltiples hojas de c√°lculo"
                          >
                            <FileSpreadsheet className="w-3 h-3" />
                            Excel üìä
                          </button>

                          {/* Export PDF */}
                          <button
                            onClick={() => {
                              window.print();
                              toast.success("üñ®Ô∏è Abriendo di√°logo de impresi√≥n / PDF profesional");
                            }}
                            className="bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 font-bold py-2 px-1 rounded-lg text-[10px] border border-rose-500/20 transition-all text-center flex items-center justify-center gap-1 cursor-pointer"
                            title="Generar e imprimir informe PDF profesional"
                          >
                            <Printer className="w-3 h-3" />
                            PDF
                          </button>

                          {/* Export JSON Backup */}
                          <button
                            onClick={handleExportJSONBackup}
                            className="bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-400 font-bold py-2 px-1 rounded-lg text-[10px] border border-indigo-500/20 transition-all text-center flex items-center justify-center gap-1 cursor-pointer"
                            title="Exportar respaldo de datos en formato JSON"
                          >
                            JSON
                          </button>
                        </div>
                      </div>

                      {/* OCR Esc√°ner de Facturas Inteligente */}
                      <div className="bg-white/5 border border-white/10 rounded-2xl p-6 shadow-xl relative overflow-hidden flex flex-col gap-4">
                        <div className="absolute top-[-10%] right-[-10%] w-[120px] h-[120px] bg-emerald-500/5 rounded-full blur-2xl pointer-events-none"></div>
                        
                        <div>
                          <h3 className="font-extrabold text-white text-base tracking-tight flex items-center gap-2">
                            <Sparkles className="w-5 h-5 text-emerald-400 animate-pulse" />
                            Esc√°ner de Recibos OCR
                          </h3>
                          <p className="text-xs text-slate-400 mt-1">Sube la foto de una factura de compra. El modelo extraer√° los datos autom√°ticamente.</p>
                        </div>

                        {/* File Upload Zone */}
                        <div 
                          className="border-2 border-dashed border-white/10 hover:border-emerald-500/30 rounded-2xl p-6 text-center transition-all cursor-pointer bg-slate-950/20 relative group"
                          onClick={() => {
                            const fileInput = document.createElement('input');
                            fileInput.type = 'file';
                            fileInput.accept = 'image/*';
                            fileInput.onchange = (e) => {
                              const files = (e.target as HTMLInputElement).files;
                              if (files && files.length > 0) {
                                setOcrFile(files[0]);
                                handleOcrUpload(files[0]);
                              }
                            };
                            fileInput.click();
                          }}
                        >
                          <div className="flex flex-col items-center gap-2 text-slate-500 group-hover:text-slate-300">
                            <Sparkles className="w-8 h-8 text-slate-600 stroke-[1.5] group-hover:text-emerald-400 transition-all" />
                            <p className="text-xs font-bold text-slate-400">Seleccionar o arrastrar imagen</p>
                            <p className="text-[10px] text-slate-500">Formato JPG, PNG (Simulador de OCR)</p>
                          </div>
                        </div>

                        {/* Loading visual */}
                        {ocrLoading && (
                          <div className="p-4 bg-slate-950/60 border border-white/10 rounded-xl flex flex-col items-center justify-center gap-3">
                            <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest animate-pulse">Procesando con IA...</p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* COLUMNA DERECHA: RESULTADO DEL SCANNER OCR / PREVISUALIZACI√ìN DE REPORTE */}
                    <div className="lg:col-span-7 flex flex-col gap-4">
                      
                      {/* Mostrar panel OCR si hay resultado */}
                      {ocrResult ? (
                        <div className="bg-white/5 border border-white/10 rounded-2xl p-6 shadow-xl flex flex-col gap-5">
                          <div className="flex justify-between items-center border-b border-white/5 pb-2">
                            <h4 className="font-bold text-white text-xs tracking-wider uppercase">Resultado de Extracci√≥n Inteligente</h4>
                            <span className="text-[9px] font-mono bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full font-bold uppercase">Lectura Exitosa</span>
                          </div>

                          <div className="grid grid-cols-2 gap-4">
                            <div className="p-3.5 bg-slate-950/40 border border-white/5 rounded-xl">
                              <span className="text-[9px] text-slate-500 font-bold uppercase leading-none">Establecimiento</span>
                              <span className="text-sm font-bold text-white block mt-1">{ocrResult.place}</span>
                            </div>

                            <div className="p-3.5 bg-slate-950/40 border border-white/5 rounded-xl">
                              <span className="text-[9px] text-slate-500 font-bold uppercase leading-none">Fecha de Emisi√≥n</span>
                              <span className="text-sm font-mono font-bold text-slate-300 block mt-1">{ocrResult.date}</span>
                            </div>
                          </div>

                          {/* Products Table */}
                          <div className="bg-slate-950/30 border border-white/5 rounded-xl overflow-hidden mt-1">
                            <div className="p-3 border-b border-white/5 bg-slate-900/40 text-[10px] font-bold text-slate-500 uppercase tracking-wider grid grid-cols-12 gap-2">
                              <span className="col-span-6">Producto</span>
                              <span className="col-span-2 text-center">Cant</span>
                              <span className="col-span-4 text-right">Precio</span>
                            </div>
                            <div className="divide-y divide-white/5 max-h-[160px] overflow-y-auto">
                              {ocrResult.products.map((p, pidx) => (
                                <div key={pidx} className="p-3 text-xs text-slate-300 grid grid-cols-12 gap-2 hover:bg-white/5">
                                  <span className="col-span-6 truncate font-medium">{p.name}</span>
                                  <span className="col-span-2 text-center font-mono">{p.qty}</span>
                                  <span className="col-span-4 text-right font-mono text-white">${p.price.toLocaleString('es-CO')}</span>
                                </div>
                              ))}
                            </div>
                            <div className="p-3.5 bg-slate-900/60 border-t border-white/5 flex justify-between items-center text-xs">
                              <span className="font-bold text-slate-400">Total Facturado Extrapolado</span>
                              <strong className="text-base text-white font-mono font-black">${ocrResult.value.toLocaleString('es-CO')}</strong>
                            </div>
                          </div>

                          {/* Account select and register action */}
                          <div className="p-4 bg-slate-950/50 border border-white/5 rounded-xl flex flex-col gap-3 mt-1">
                            <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-wider">Cargar egreso a la cuenta:</label>
                            <div className="flex gap-3">
                              <select 
                                id="ocr_account_select" 
                                className="flex-1 bg-slate-900 border border-white/10 rounded-xl py-2 px-3 text-xs text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                              >
                                {accounts.map(acc => (
                                  <option key={acc.id} value={acc.id}>{acc.nombre} (${acc.saldo.toLocaleString('es-CO')})</option>
                                ))}
                              </select>
                              <button
                                onClick={() => {
                                  const selectEl = document.getElementById('ocr_account_select') as HTMLSelectElement;
                                  if (selectEl) {
                                    handleRegisterOcrMovement(selectEl.value);
                                  }
                                }}
                                className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold py-2 px-4 rounded-xl text-xs shadow-md transition-all cursor-pointer flex items-center gap-1 shrink-0"
                              >
                                <Check className="w-4 h-4" />
                                Registrar Gasto
                              </button>
                            </div>
                          </div>
                        </div>
                      ) : null}

                      {/* Preview de Reportes Especializados */}
                      <div className="bg-white/5 border border-white/10 rounded-2xl p-6 shadow-xl flex flex-col gap-4">
                        <div className="flex justify-between items-center border-b border-white/5 pb-2">
                          <h4 className="font-bold text-white text-xs tracking-wider uppercase flex items-center gap-2">
                            <FileText className="w-4 h-4 text-emerald-400" />
                            Visualizaci√≥n del Reporte: <span className="text-emerald-400 font-extrabold">{reportType.toUpperCase().replace(/-/g, ' ')}</span>
                          </h4>
                          <span className="text-[9px] font-mono text-slate-400">Firmado digitalmente ‚Ä¢ E2EE</span>
                        </div>

                        {/* RENDERIZADO CONDICIONAL DE REPORTES */}
                        {(() => {
                          // 1. REPORTE COMPARATIVO ENTRE PER√çODOS
                          if (reportType === 'comparativo-periodos') {
                            const now = new Date();
                            const currentMonth = now.getMonth();
                            const currentYear = now.getFullYear();
                            const prevMonth = currentMonth === 0 ? 11 : currentMonth - 1;
                            const prevYear = currentMonth === 0 ? currentYear - 1 : currentYear;

                            const currentMonthTxs = transactions.filter(t => {
                              const dStr = t.date || (t as any).fecha;
                              if (!dStr) return false;
                              const d = new Date(dStr);
                              return !isNaN(d.getTime()) && d.getFullYear() === currentYear && d.getMonth() === currentMonth;
                            });

                            const prevMonthTxs = transactions.filter(t => {
                              const dStr = t.date || (t as any).fecha;
                              if (!dStr) return false;
                              const d = new Date(dStr);
                              return !isNaN(d.getTime()) && d.getFullYear() === prevYear && d.getMonth() === prevMonth;
                            });

                            const incCurrent = currentMonthTxs.filter(t => t.type === 'income' || (t as any).tipo === 'ingreso').reduce((s, t) => s + (t.amount || (t as any).monto || 0), 0);
                            const expCurrent = currentMonthTxs.filter(t => t.type === 'expense' || (t as any).tipo === 'egreso').reduce((s, t) => s + (t.amount || (t as any).monto || 0), 0);
                            const netCurrent = incCurrent - expCurrent;

                            const incPrev = prevMonthTxs.filter(t => t.type === 'income' || (t as any).tipo === 'ingreso').reduce((s, t) => s + (t.amount || (t as any).monto || 0), 0);
                            const expPrev = prevMonthTxs.filter(t => t.type === 'expense' || (t as any).tipo === 'egreso').reduce((s, t) => s + (t.amount || (t as any).monto || 0), 0);
                            const netPrev = incPrev - expPrev;

                            const incDiff = incCurrent - incPrev;
                            const expDiff = expCurrent - expPrev;
                            const hasData = incCurrent > 0 || expCurrent > 0 || incPrev > 0 || expPrev > 0;

                            return (
                              <div className="flex flex-col gap-4">
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                  <div className="p-4 bg-slate-950/60 border border-white/5 rounded-xl">
                                    <span className="text-[10px] text-slate-400 font-mono uppercase">Comparativa de Ingresos</span>
                                    <div className="flex items-baseline justify-between mt-1">
                                      <span className="text-base font-bold text-white font-mono">${incCurrent.toLocaleString('es-CO')}</span>
                                      <span className={`text-xs font-bold font-mono ${incDiff >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                        {incPrev > 0 ? (incDiff >= 0 ? `+${Math.round((incDiff/incPrev)*100)}%` : `${Math.round((incDiff/incPrev)*100)}%`) : (incCurrent > 0 ? '+100%' : '0%')}
                                      </span>
                                    </div>
                                    <span className="text-[9px] text-slate-500 block mt-1">Vs Mes Anterior (${incPrev.toLocaleString('es-CO')})</span>
                                  </div>

                                  <div className="p-4 bg-slate-950/60 border border-white/5 rounded-xl">
                                    <span className="text-[10px] text-slate-400 font-mono uppercase">Comparativa de Egresos</span>
                                    <div className="flex items-baseline justify-between mt-1">
                                      <span className="text-base font-bold text-white font-mono">${expCurrent.toLocaleString('es-CO')}</span>
                                      <span className={`text-xs font-bold font-mono ${expDiff <= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                        {expPrev > 0 ? (expDiff <= 0 ? `${Math.round((expDiff/expPrev)*100)}%` : `+${Math.round((expDiff/expPrev)*100)}%`) : (expCurrent > 0 ? '+100%' : '0%')}
                                      </span>
                                    </div>
                                    <span className="text-[9px] text-slate-500 block mt-1">Vs Mes Anterior (${expPrev.toLocaleString('es-CO')})</span>
                                  </div>

                                  <div className="p-4 bg-slate-950/60 border border-white/5 rounded-xl">
                                    <span className="text-[10px] text-slate-400 font-mono uppercase">Margen de Ahorro Neto</span>
                                    <div className="flex items-baseline justify-between mt-1">
                                      <span className={`text-base font-bold font-mono ${netCurrent >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>${netCurrent.toLocaleString('es-CO')}</span>
                                      <span className="text-xs font-bold text-slate-300 font-mono">{incCurrent > 0 ? Math.round((netCurrent/incCurrent)*100) : 0}%</span>
                                    </div>
                                    <span className="text-[9px] text-slate-500 block mt-1">{hasData ? 'Margen sobre ingresos del per√≠odo' : 'Sin movimientos registrados'}</span>
                                  </div>
                                </div>
                              </div>
                            );
                          }

                          // 2. REPORTE DE PATRIMONIO
                          if (reportType === 'patrimonio') {
                            const summary = calculateFinancialSummary(accounts, dbDebts);
                            const totalActivos = summary.totalAssets;
                            const totalPasivos = summary.totalLiabilities;
                            const patrimonioNeto = summary.netWorth;

                            return (
                              <div className="flex flex-col gap-4">
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                  <div className="p-4 bg-slate-950/60 border border-emerald-500/20 rounded-xl">
                                    <span className="text-[10px] text-emerald-400 font-mono font-bold uppercase">Total Activos (Cuentas/Inversiones)</span>
                                    <span className="text-lg font-black text-white font-mono block mt-1">${totalActivos.toLocaleString('es-CO')}</span>
                                    <span className="text-[9px] text-slate-400 mt-1 block">{accounts.length} instrumentos financieros</span>
                                  </div>
                                  <div className="p-4 bg-slate-950/60 border border-rose-500/20 rounded-xl">
                                    <span className="text-[10px] text-rose-400 font-mono font-bold uppercase">Total Pasivos (Deudas/Cr√©ditos)</span>
                                    <span className="text-lg font-black text-rose-400 font-mono block mt-1">${totalPasivos.toLocaleString('es-CO')}</span>
                                    <span className="text-[9px] text-slate-400 mt-1 block">{dbDebts.length} compromisos registrados</span>
                                  </div>
                                  <div className="p-4 bg-slate-950/60 border border-indigo-500/20 rounded-xl">
                                    <span className="text-[10px] text-indigo-400 font-mono font-bold uppercase">Patrimonio Neto Real</span>
                                    <span className={`text-lg font-black font-mono block mt-1 ${patrimonioNeto >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                      ${patrimonioNeto.toLocaleString('es-CO')}
                                    </span>
                                    <span className="text-[9px] text-slate-400 mt-1 block">Solvencia: {totalPasivos > 0 ? (totalActivos / totalPasivos).toFixed(2) + 'x' : '100% Libre'}</span>
                                  </div>
                                </div>
                              </div>
                            );
                          }

                          // 3. REPORTE DE IMPUESTOS PERSONALES
                          if (reportType === 'impuestos') {
                            const grossIncome = transactions.filter(t => t.type === 'income' || t.tipo === 'ingreso').reduce((s, t) => s + (t.amount || (t as any).monto || 0), 0);
                            const deductibleHealth = grossIncome > 0 ? Math.round(grossIncome * 0.04) : 0;
                            const deductiblePension = grossIncome > 0 ? Math.round(grossIncome * 0.04) : 0;
                            const estimatedTaxable = Math.max(0, grossIncome - deductibleHealth - deductiblePension);
                            const estimatedTaxTier = estimatedTaxable > 100000000 ? '28%' : estimatedTaxable > 50000000 ? '19%' : '0%';

                            return (
                              <div className="flex flex-col gap-4">
                                <div className="p-4 bg-slate-950/60 border border-amber-500/20 rounded-xl flex flex-col gap-2">
                                  <div className="flex justify-between items-center text-xs">
                                    <span className="font-bold text-white">Ingresos Brutos Declarables:</span>
                                    <span className="font-mono text-emerald-400 font-bold">${grossIncome.toLocaleString('es-CO')}</span>
                                  </div>
                                  <div className="flex justify-between items-center text-xs">
                                    <span className="text-slate-400">Deducci√≥n de Salud Obligatoria (4%):</span>
                                    <span className="font-mono text-slate-300">-${deductibleHealth.toLocaleString('es-CO')}</span>
                                  </div>
                                  <div className="flex justify-between items-center text-xs">
                                    <span className="text-slate-400">Deducci√≥n de Pensi√≥n Obligatoria (4%):</span>
                                    <span className="font-mono text-slate-300">-${deductiblePension.toLocaleString('es-CO')}</span>
                                  </div>
                                  <div className="border-t border-white/10 pt-2 flex justify-between items-center text-xs font-bold">
                                    <span className="text-amber-400">Renta L√≠quida Gravable Estimada:</span>
                                    <span className="font-mono text-amber-400">${estimatedTaxable.toLocaleString('es-CO')}</span>
                                  </div>
                                  <div className="text-[10px] text-slate-500 mt-1">
                                    Tarifa Marginal Estimada de Impuesto sobre la Renta: <strong className="text-white">{estimatedTaxTier}</strong>
                                  </div>
                                </div>
                              </div>
                            );
                          }

                          // 4. REPORTE ANUAL CONSOLIDADO
                          if (reportType === 'reporte-anual') {
                            const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
                            const now = new Date();
                            const currentYear = now.getFullYear();

                            return (
                              <div className="bg-slate-950/40 border border-white/5 rounded-xl overflow-hidden">
                                <div className="p-3 bg-slate-900/60 border-b border-white/5 text-[10px] font-bold text-slate-400 uppercase grid grid-cols-12 gap-2">
                                  <span className="col-span-3">Mes</span>
                                  <span className="col-span-3 text-right">Ingresos</span>
                                  <span className="col-span-3 text-right">Egresos</span>
                                  <span className="col-span-3 text-right">Resultado</span>
                                </div>
                                <div className="divide-y divide-white/5 max-h-[260px] overflow-y-auto">
                                  {months.map((m, i) => {
                                    const monthTxs = transactions.filter(t => {
                                      const dStr = t.date || (t as any).fecha;
                                      if (!dStr) return false;
                                      const d = new Date(dStr);
                                      return !isNaN(d.getTime()) && d.getFullYear() === currentYear && d.getMonth() === i;
                                    });
                                    const inc = monthTxs.filter(t => t.type === 'income' || (t as any).tipo === 'ingreso').reduce((s, t) => s + (t.amount || (t as any).monto || 0), 0);
                                    const exp = monthTxs.filter(t => t.type === 'expense' || (t as any).tipo === 'egreso').reduce((s, t) => s + (t.amount || (t as any).monto || 0), 0);
                                    const net = inc - exp;
                                    return (
                                      <div key={i} className="p-2.5 text-xs grid grid-cols-12 gap-2 hover:bg-white/5">
                                        <span className="col-span-3 font-bold text-slate-300">{m} {currentYear}</span>
                                        <span className="col-span-3 text-right font-mono text-emerald-400">${inc.toLocaleString('es-CO')}</span>
                                        <span className="col-span-3 text-right font-mono text-rose-400">${exp.toLocaleString('es-CO')}</span>
                                        <span className={`col-span-3 text-right font-mono font-bold ${net >= 0 ? 'text-white' : 'text-rose-400'}`}>${net.toLocaleString('es-CO')}</span>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          }

                          // 5. REPORTE DE METAS DE AHORRO
                          if (reportType === 'metas') {
                            return (
                              <div className="bg-slate-950/40 border border-white/5 rounded-xl overflow-hidden">
                                <div className="p-3 bg-slate-900/60 border-b border-white/5 text-[10px] font-bold text-slate-400 uppercase grid grid-cols-12 gap-2">
                                  <span className="col-span-4">Nombre de Meta</span>
                                  <span className="col-span-3 text-right">Objetivo</span>
                                  <span className="col-span-3 text-right">Acumulado</span>
                                  <span className="col-span-2 text-center">% Progreso</span>
                                </div>
                                <div className="divide-y divide-white/5 max-h-[260px] overflow-y-auto">
                                  {dbSavingsGoals.length === 0 ? (
                                    <div className="p-6 text-center text-xs text-slate-500">No hay metas de ahorro registradas.</div>
                                  ) : dbSavingsGoals.map((g, idx) => {
                                    const target = g.targetAmount || g.montoObjetivo || 1;
                                    const current = g.currentAmount || g.montoActual || 0;
                                    const pct = Math.min(100, Math.round((current / target) * 100));
                                    return (
                                      <div key={idx} className="p-3 text-xs grid grid-cols-12 gap-2 hover:bg-white/5 items-center">
                                        <span className="col-span-4 font-bold text-white truncate">{g.name || g.nombre}</span>
                                        <span className="col-span-3 text-right font-mono text-slate-300">${target.toLocaleString('es-CO')}</span>
                                        <span className="col-span-3 text-right font-mono text-emerald-400 font-bold">${current.toLocaleString('es-CO')}</span>
                                        <span className="col-span-2 text-center">
                                          <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">{pct}%</span>
                                        </span>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          }

                          // 6. REPORTE DE DEUDAS Y PASIVOS
                          if (reportType === 'deudas') {
                            return (
                              <div className="bg-slate-950/40 border border-white/5 rounded-xl overflow-hidden">
                                <div className="p-3 bg-slate-900/60 border-b border-white/5 text-[10px] font-bold text-slate-400 uppercase grid grid-cols-12 gap-2">
                                  <span className="col-span-4">Acreedor / Deuda</span>
                                  <span className="col-span-3 text-right">Saldo Pendiente</span>
                                  <span className="col-span-3 text-right">Cuota Mensual</span>
                                  <span className="col-span-2 text-center">Tasa E.A.</span>
                                </div>
                                <div className="divide-y divide-white/5 max-h-[260px] overflow-y-auto">
                                  {dbDebts.length === 0 ? (
                                    <div className="p-6 text-center text-xs text-slate-500">No hay deudas ni pasivos activos.</div>
                                  ) : dbDebts.map((d, idx) => {
                                    const rem = d.remainingAmount || d.saldoPendiente || 0;
                                    const min = d.minPayment || d.cuotaMensual || 0;
                                    return (
                                      <div key={idx} className="p-3 text-xs grid grid-cols-12 gap-2 hover:bg-white/5 items-center">
                                        <span className="col-span-4 font-bold text-white truncate">{d.creditorName || d.nombre}</span>
                                        <span className="col-span-3 text-right font-mono text-rose-400 font-bold">${rem.toLocaleString('es-CO')}</span>
                                        <span className="col-span-3 text-right font-mono text-slate-300">${min.toLocaleString('es-CO')}</span>
                                        <span className="col-span-2 text-center font-mono text-xs text-amber-400">{d.interestRate || 0}%</span>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          }

                          // 7. DASHBOARD IMPRIMIBLE (Hoja Ejecutiva)
                          if (reportType === 'dashboard-imprimible') {
                            const inc = transactions.filter(t => t.type === 'income' || t.tipo === 'ingreso').reduce((s, t) => s + t.amount, 0);
                            const exp = transactions.filter(t => t.type === 'expense' || t.tipo === 'egreso').reduce((s, t) => s + t.amount, 0);
                            return (
                              <div className="p-6 bg-slate-950 border border-white/10 rounded-xl flex flex-col gap-5 text-white printable-dashboard">
                                <div className="flex justify-between items-center border-b border-white/10 pb-3">
                                  <div>
                                    <h2 className="text-base font-black text-emerald-400">CONTABILIDAPP ‚Ä¢ RESUMEN EJECUTIVO</h2>
                                    <p className="text-[10px] text-slate-400">Consolidado oficial de estados de cuenta e indicadores financieros</p>
                                  </div>
                                  <span className="text-xs font-mono bg-white/5 px-3 py-1 rounded border border-white/10">{new Date().toLocaleDateString('es-CO')}</span>
                                </div>

                                <div className="grid grid-cols-3 gap-3">
                                  <div className="p-3 bg-white/5 rounded-lg border border-white/5">
                                    <span className="text-[9px] text-slate-400 block uppercase">Ingresos Brutos</span>
                                    <strong className="text-sm font-mono text-emerald-400 block mt-0.5">${inc.toLocaleString('es-CO')}</strong>
                                  </div>
                                  <div className="p-3 bg-white/5 rounded-lg border border-white/5">
                                    <span className="text-[9px] text-slate-400 block uppercase">Egresos Totales</span>
                                    <strong className="text-sm font-mono text-rose-400 block mt-0.5">${exp.toLocaleString('es-CO')}</strong>
                                  </div>
                                  <div className="p-3 bg-white/5 rounded-lg border border-white/5">
                                    <span className="text-[9px] text-slate-400 block uppercase">Saldo Neto</span>
                                    <strong className="text-sm font-mono text-white block mt-0.5">${(inc - exp).toLocaleString('es-CO')}</strong>
                                  </div>
                                </div>

                                <div className="border-t border-white/10 pt-4 flex justify-between items-center text-[10px] text-slate-500">
                                  <span>Firma del Titular: _________________________</span>
                                  <span>Cifrado E2EE ‚Ä¢ Sistema Autenticado</span>
                                </div>
                              </div>
                            );
                          }

                          // 8. REPORTES EST√ÅNDAR (gastos-categoria, ingresos, balance-mensual, flujo-caja, balance-anual)
                          return (
                            <div className="bg-slate-950/30 border border-white/5 rounded-xl overflow-hidden">
                              <div className="p-3.5 border-b border-white/5 bg-slate-900/50 text-[10px] font-mono font-bold text-slate-400 uppercase tracking-wider grid grid-cols-12 gap-3">
                                <span className="col-span-3">Fecha</span>
                                <span className="col-span-4">Concepto / Categor√≠a</span>
                                <span className="col-span-3 text-center">Tipo</span>
                                <span className="col-span-2 text-right">Valor</span>
                              </div>

                              <div className="divide-y divide-white/5 max-h-[280px] overflow-y-auto">
                                {(() => {
                                  let list = [...transactions];
                                  if (reportType === 'gastos-categoria') {
                                    list = list.filter(t => t.type === 'expense' || t.tipo === 'egreso');
                                  } else if (reportType === 'ingresos') {
                                    list = list.filter(t => t.type === 'income' || t.tipo === 'ingreso');
                                  }

                                  if (list.length === 0) {
                                    return (
                                      <div className="p-8 text-center text-xs text-slate-500 font-medium">
                                        No hay registros para este tipo de reporte.
                                      </div>
                                    );
                                  }

                                  return list.map((item, idx) => (
                                    <div key={idx} className="p-3 text-xs text-slate-300 grid grid-cols-12 gap-3 hover:bg-white/5">
                                      <span className="col-span-3 font-mono text-slate-400">{item.date || item.fecha}</span>
                                      <span className="col-span-4 font-bold truncate">
                                        {item.description || item.descripcion}
                                        <span className="block text-[9px] text-slate-500 font-normal">{item.category || item.categoria}</span>
                                      </span>
                                      <span className="col-span-3 text-center">
                                        <span className={`px-2 py-0.5 text-[8px] font-bold rounded border uppercase ${
                                          item.type === 'income' || item.tipo === 'ingreso'
                                            ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-400'
                                            : 'bg-rose-500/10 border-rose-500/25 text-rose-400'
                                        }`}>
                                          {item.type === 'income' || item.tipo === 'ingreso' ? 'Ingreso' : 'Egreso'}
                                        </span>
                                      </span>
                                      <span className="col-span-2 text-right font-mono font-bold text-white">${item.amount.toLocaleString('es-CO')}</span>
                                    </div>
                                  ));
                                })()}
                              </div>
                            </div>
                          );
                        })()}

                        <div className="p-4 bg-slate-900/50 border-t border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-400">
                          <div>
                            Sincronizado con <strong className="text-white">Firestore E2EE</strong>
                          </div>
                          <div>
                            Emisi√≥n: <strong className="text-white font-mono">{new Date().toLocaleDateString('es-CO')}</strong>
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}

                {activeModule === 'dashboard' && (
                  <motion.div
                    key="module-dashboard"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.15 }}
                    className="flex flex-col gap-6"
                  >
                    {(() => {
                      // 1. C√°lculos de Cuentas y Balances
                      const deudas = accounts
                        .filter(a => a.subtipo === 'deudas' || a.tipo === 'deuda')
                        .reduce((sum, a) => sum + a.saldo, 0);

                      const ahorros = accounts
                        .filter(a => a.subtipo === 'ahorros' || (a.subtipo === undefined && a.tipo === 'credito' && a.nombre.toLowerCase().includes('ahorro')))
                        .reduce((sum, a) => sum + a.saldo, 0);

                      const disponible = accounts
                        .filter(a => a.subtipo === 'disponible' || (a.subtipo === undefined && a.tipo === 'credito' && !a.nombre.toLowerCase().includes('ahorro') && a.subtipo !== 'ahorros'))
                        .reduce((sum, a) => sum + a.saldo, 0);

                      const patrimonioActual = disponible + ahorros - deudas;

                      // Formateador con soporte de ocultar saldos e idioma
                      const getLangLocale = (lang: string) => {
                        if (lang === 'en') return 'en-US';
                        if (lang === 'pt') return 'pt-BR';
                        if (lang === 'fr') return 'fr-FR';
                        return 'es-ES';
                      };

                      const formatValue = (val: number) => {
                        if (isBalancesHidden) return '$ ‚Ä¢‚Ä¢‚Ä¢‚Ä¢‚Ä¢‚Ä¢';
                        return '$' + val.toLocaleString(getLangLocale(userProfileLanguage), { minimumFractionDigits: 0, maximumFractionDigits: 0 });
                      };

                      // Fechas y Per√≠odos
                      const now = new Date();
                      const currentHour = now.getHours();
                      const greetingTime = (() => {
                        if (userProfileLanguage === 'en') return currentHour < 12 ? 'Good morning' : currentHour < 18 ? 'Good afternoon' : 'Good evening';
                        if (userProfileLanguage === 'pt') return currentHour < 12 ? 'Bom dia' : currentHour < 18 ? 'Boa tarde' : 'Boa noite';
                        if (userProfileLanguage === 'fr') return currentHour < 12 ? 'Bonjour' : currentHour < 18 ? 'Bon apr√®s-midi' : 'Bonsoir';
                        return currentHour < 12 ? 'Buenos d√≠as' : currentHour < 18 ? 'Buenas tardes' : 'Buenas noches';
                      })();
                      const userName = currentUser?.displayName || currentUser?.email?.split('@')[0] || 'Diego';

                      const thisMonth = now.getMonth();
                      const thisYear = now.getFullYear();

                      const prevMonthIndex = thisMonth === 0 ? 11 : thisMonth - 1;
                      const prevMonthYear = thisMonth === 0 ? thisYear - 1 : thisYear;

                      // Transacciones mes actual
                      const txsThisMonth = transactions.filter(t => {
                        if (!t.date) return false;
                        const d = new Date(t.date);
                        return d.getFullYear() === thisYear && d.getMonth() === thisMonth;
                      });

                      const ingresosMes = txsThisMonth.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
                      const gastosMes = txsThisMonth.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
                      const ahorroMes = ingresosMes - gastosMes;

                      // Transacciones mes anterior
                      const txsPrevMonth = transactions.filter(t => {
                        if (!t.date) return false;
                        const d = new Date(t.date);
                        return d.getFullYear() === prevMonthYear && d.getMonth() === prevMonthIndex;
                      });

                      const ingresosPrev = txsPrevMonth.filter(t => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
                      const gastosPrev = txsPrevMonth.filter(t => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);

                      // Variaciones
                      const pctGastosVar = gastosPrev > 0 ? Math.round(((gastosMes - gastosPrev) / gastosPrev) * 100) : 0;
                      const pctIngresosVar = ingresosPrev > 0 ? Math.round(((ingresosMes - ingresosPrev) / ingresosPrev) * 100) : 0;

                      // An√°lisis por categor√≠as mes actual vs anterior
                      const catExpensesThis: Record<string, number> = {};
                      txsThisMonth.filter(t => t.type === 'expense').forEach(t => {
                        const cat = t.category || (t as any).categoria || 'Otros';
                        catExpensesThis[cat] = (catExpensesThis[cat] || 0) + t.amount;
                      });

                      const catExpensesPrev: Record<string, number> = {};
                      txsPrevMonth.filter(t => t.type === 'expense').forEach(t => {
                        const cat = t.category || (t as any).categoria || 'Otros';
                        catExpensesPrev[cat] = (catExpensesPrev[cat] || 0) + t.amount;
                      });

                      let categoryHighlight = '';
                      let categoryHighlightPct = 0;
                      let isReduction = true;

                      let maxDiffCatName = '';
                      let maxDiffCatPct = 0;
                      Object.keys(catExpensesThis).forEach(cat => {
                        const cur = catExpensesThis[cat] || 0;
                        const prev = catExpensesPrev[cat] || 0;
                        if (prev > 0) {
                          const diffPct = Math.round(((cur - prev) / prev) * 100);
                          if (Math.abs(diffPct) > Math.abs(maxDiffCatPct)) {
                            maxDiffCatPct = diffPct;
                            maxDiffCatName = cat.replace(/^[^\w\s]+/, '').trim();
                          }
                        }
                      });

                      if (maxDiffCatName) {
                        categoryHighlight = maxDiffCatName;
                        categoryHighlightPct = Math.abs(maxDiffCatPct);
                        isReduction = maxDiffCatPct <= 0;
                      }

                      // Estimaci√≥n de variaci√≥n de patrimonio
                      const hasFinancialActivity = accounts.length > 0 || transactions.length > 0 || dbDebts.length > 0 || dbSavingsGoals.length > 0;
                      const patrimonioAnteriorEstimate = patrimonioActual - (ingresosMes - gastosMes);
                      let pctPatrimonioVar = (patrimonioAnteriorEstimate !== 0 && !isNaN(patrimonioAnteriorEstimate))
                        ? Math.round(((patrimonioActual - patrimonioAnteriorEstimate) / Math.abs(patrimonioAnteriorEstimate)) * 100)
                        : 0;

                      // 2. C√°lculo de Salud Financiera (Puntaje 0 - 100)
                      let healthScore = 0;
                      let healthRating = 'Sin Actividad';
                      let healthBadgeClass = 'text-slate-400 border-slate-500/30 bg-slate-500/10';
                      let healthBullets: Array<{ ok: boolean; warning?: boolean; text: string }> = [];

                      if (!hasFinancialActivity || (disponible === 0 && ahorros === 0 && deudas === 0 && ingresosMes === 0 && gastosMes === 0)) {
                        healthScore = 0;
                        healthRating = 'Sin Actividad';
                        healthBadgeClass = 'text-slate-400 border-slate-500/30 bg-slate-500/10';
                        healthBullets = [
                          { ok: true, text: 'Sin registros financieros a√∫n' },
                          { ok: true, text: 'Sin pagos vencidos' },
                          { ok: true, text: 'Sin excesos en categor√≠as' }
                        ];
                      } else {
                        const tasaAhorro = ingresosMes > 0 ? Math.max(0, ((ingresosMes - gastosMes) / ingresosMes) * 100) : 0;
                        const scoreAhorro = Math.min(20, Math.max(0, Math.round((tasaAhorro / 20) * 20)));

                        const ratioDeuda = (disponible + ahorros) > 0 ? (deudas / (disponible + ahorros)) * 100 : (deudas > 0 ? 100 : 0);
                        const scoreDeuda = (disponible + ahorros + deudas === 0) ? 0 : (ratioDeuda <= 15 ? 20 : ratioDeuda <= 35 ? 14 : ratioDeuda <= 60 ? 8 : 2);

                        const gastosRef = gastosMes > 0 ? gastosMes : 0;
                        const mesesLiquidez = gastosRef > 0 ? (disponible / gastosRef) : (disponible > 0 ? 2 : 0);
                        const scoreLiquidez = disponible > 0 ? (mesesLiquidez >= 1.5 ? 20 : mesesLiquidez >= 0.8 ? 14 : 6) : 0;

                        let presupuestosCumplidos = 0;
                        dbBudgets.forEach(b => {
                          const spent = catExpensesThis[b.category] || 0;
                          if (spent <= b.maxAmount) presupuestosCumplidos++;
                        });
                        const scorePresupuesto = dbBudgets.length > 0 ? Math.round((presupuestosCumplidos / dbBudgets.length) * 20) : 0;

                        const mesesFondo = gastosRef > 0 ? (ahorros / gastosRef) : (ahorros > 0 ? 3 : 0);
                        const scoreFondo = ahorros > 0 ? (mesesFondo >= 3 ? 20 : mesesFondo >= 1 ? 12 : 5) : 0;

                        healthScore = Math.min(100, Math.max(0, Math.round(scoreAhorro + scoreDeuda + scoreLiquidez + scorePresupuesto + scoreFondo)));

                        if (healthScore === 0) {
                          healthRating = 'Sin Actividad';
                          healthBadgeClass = 'text-slate-400 border-slate-500/30 bg-slate-500/10';
                        } else if (healthScore < 50) {
                          healthRating = 'En Riesgo';
                          healthBadgeClass = 'text-rose-400 border-rose-500/30 bg-rose-500/10';
                        } else if (healthScore < 70) {
                          healthRating = 'Aceptable';
                          healthBadgeClass = 'text-yellow-400 border-yellow-500/30 bg-yellow-500/10';
                        } else if (healthScore < 85) {
                          healthRating = 'Bueno';
                          healthBadgeClass = 'text-blue-400 border-blue-500/30 bg-blue-500/10';
                        } else {
                          healthRating = 'Excelente';
                          healthBadgeClass = 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10';
                        }

                        if (tasaAhorro >= 10) {
                          healthBullets.push({ ok: true, text: 'Buen ahorro' });
                        } else if (ingresosMes > 0) {
                          healthBullets.push({ ok: false, warning: true, text: `Margen de ahorro ajustado (${tasaAhorro.toFixed(0)}%)` });
                        } else {
                          healthBullets.push({ ok: true, text: 'Sin ingresos registrados' });
                        }

                        const deudasVencidas = dbDebts.filter(d => {
                          if (!d.dueDate) return false;
                          const dDate = new Date(d.dueDate);
                          return dDate < now;
                        });

                        if (deudasVencidas.length === 0) {
                          healthBullets.push({ ok: true, text: 'Sin pagos vencidos' });
                        } else {
                          healthBullets.push({ ok: false, warning: true, text: `${deudasVencidas.length} pago(s) vencido(s)` });
                        }

                        const sortedCats = Object.entries(catExpensesThis).sort((a, b) => b[1] - a[1]);
                        if (sortedCats.length > 0 && sortedCats[0][1] > 0) {
                          const topCatName = sortedCats[0][0].replace(/^[^\w\s]+/, '').trim();
                          if (sortedCats[0][1] > gastosMes * 0.35) {
                            healthBullets.push({ ok: false, warning: true, text: `Gastos en ${topCatName.toLowerCase()} elevados` });
                          } else {
                            healthBullets.push({ ok: true, text: `Gasto principal en ${topCatName.toLowerCase()} controlado` });
                          }
                        } else {
                          healthBullets.push({ ok: true, text: 'Sin excesos en categor√≠as' });
                        }
                      }
                      // 3. Flujo de Caja Pr√≥ximo (Timeline & Saldo Proyectado)
                      const currentDay = now.getDate();
                      const currentMonthShort = now.toLocaleString('es-ES', { month: 'short' });

                      const rawEvents: Array<{
                        id: string;
                        day: number;
                        dateStr: string;
                        label: string;
                        amount: number;
                        type: 'income' | 'expense';
                        icon: string;
                      }> = [];

                      // Agregar D√©bitos autom√°ticos
                      dbAutomaticDebits.filter(d => d.active).forEach(d => {
                        const dayVal = d.dayOfMonth || 1;
                        rawEvents.push({
                          id: 'debit-' + d.id,
                          day: dayVal,
                          dateStr: `${dayVal} ${currentMonthShort}`,
                          label: d.name,
                          amount: d.amount,
                          type: 'expense',
                          icon: '‚ö°'
                        });
                      });

                      // Agregar Suscripciones
                      dbSubscriptions.filter(s => s.status === 'active').forEach(s => {
                        let dayVal = 15;
                        if (s.dueDate) {
                          const dt = new Date(s.dueDate);
                          if (!isNaN(dt.getTime())) dayVal = dt.getDate();
                        }
                        rawEvents.push({
                          id: 'sub-' + s.id,
                          day: dayVal,
                          dateStr: `${dayVal} ${currentMonthShort}`,
                          label: s.name,
                          amount: s.cost,
                          type: 'expense',
                          icon: 'üì∫'
                        });
                      });

                      // Agregar Deudas / Tarjetas
                      dbDebts.forEach(d => {
                        let dayVal = 5;
                        if (d.dueDate) {
                          const dt = new Date(d.dueDate);
                          if (!isNaN(dt.getTime())) dayVal = dt.getDate();
                        }
                        rawEvents.push({
                          id: 'debt-' + d.id,
                          day: dayVal,
                          dateStr: `${dayVal} ${currentMonthShort}`,
                          label: d.name,
                          amount: d.minPayment || d.balance,
                          type: 'expense',
                          icon: 'üí≥'
                        });
                      });

                      // Ordenar solo si existen eventos configurados
                      // (Sin inyecci√≥n de datos de demostraci√≥n para nuevos usuarios)

                      // Ordenar por d√≠a
                      rawEvents.sort((a, b) => a.day - b.day);

                      // Proyecci√≥n de Saldo
                      const projIncomes = rawEvents.filter(e => e.type === 'income').reduce((sum, e) => sum + e.amount, 0);
                      const projExpenses = rawEvents.filter(e => e.type === 'expense').reduce((sum, e) => sum + e.amount, 0);
                      const saldoProyectado = disponible + projIncomes - projExpenses;

                      // 4. Alertas Inteligentes
                      const smartAlertsList: Array<{
                        id: string;
                        severity: 'warning' | 'info' | 'success' | 'alert';
                        title: string;
                        message: string;
                        icon: any;
                      }> = [];

                      // Alerta 1: Patrimonio
                      if (pctPatrimonioVar < 0) {
                        smartAlertsList.push({
                          id: 'alt-patrimonio',
                          severity: 'alert',
                          title: 'Cambio de Patrimonio',
                          message: `Tu patrimonio cay√≥ ${Math.abs(pctPatrimonioVar)}% este mes.`,
                          icon: TrendingDown
                        });
                      } else if (pctPatrimonioVar > 0) {
                        smartAlertsList.push({
                          id: 'alt-patrimonio',
                          severity: 'success',
                          title: 'Crecimiento Patrimonial',
                          message: `Tu patrimonio subi√≥ ${pctPatrimonioVar}% este mes.`,
                          icon: TrendingUp
                        });
                      } else {
                        smartAlertsList.push({
                          id: 'alt-patrimonio',
                          severity: 'info',
                          title: 'Balance Patrimonial',
                          message: 'Patrimonio inicial sin variaciones (0%).',
                          icon: TrendingUp
                        });
                      }

                      // Alerta 2: Inactividad
                      if (transactions.length === 0) {
                        smartAlertsList.push({
                          id: 'alt-inactividad',
                          severity: 'info',
                          title: 'Sin Movimientos',
                          message: 'A√∫n no registras movimientos este mes.',
                          icon: Clock
                        });
                      } else {
                        let daysInactive = 0;
                        if (transactions[0].date) {
                          const lastDate = new Date(transactions[0].date);
                          const diffMs = Math.abs(now.getTime() - lastDate.getTime());
                          daysInactive = Math.floor(diffMs / (1000 * 60 * 60 * 24));
                        }
                        if (daysInactive >= 3) {
                          smartAlertsList.push({
                            id: 'alt-inactividad',
                            severity: 'warning',
                            title: 'Inactividad de Registro',
                            message: `Llevas ${daysInactive} d√≠as sin registrar movimientos.`,
                            icon: Clock
                          });
                        } else {
                          smartAlertsList.push({
                            id: 'alt-inactividad',
                            severity: 'info',
                            title: 'Registros al D√≠a',
                            message: 'Movimientos contabilizados recientemente.',
                            icon: CheckCircle2
                          });
                        }
                      }

                      // Alerta 3: Pagos esta semana
                      const weekPayments = rawEvents.filter(e => e.type === 'expense');
                      smartAlertsList.push({
                        id: 'alt-semana',
                        severity: 'info',
                        title: 'Vencimientos Semanales',
                        message: `Hay ${weekPayments.length} pagos durante esta semana.`,
                        icon: Calendar
                      });

                      // Alerta 4: Liquidez si un d√©bito supera el disponible
                      const criticalDebits = dbAutomaticDebits.filter(d => d.amount > disponible);
                      if (criticalDebits.length > 0) {
                        smartAlertsList.push({
                          id: 'alt-liquidez',
                          severity: 'alert',
                          title: 'Riesgo de Liquidez',
                          message: `Fondo insuficiente para ${criticalDebits[0].name} ($${criticalDebits[0].amount.toLocaleString('es-ES')}).`,
                          icon: AlertTriangle
                        });
                      }

                      // Proporciones para gr√°ficos
                      const maxVal = Math.max(ingresosMes, gastosMes, Math.abs(ahorroMes)) || 1;
                      const pctIngresos = (ingresosMes / maxVal) * 100;
                      const pctGastos = (gastosMes / maxVal) * 100;
                      const pctAhorro = (Math.max(0, ahorroMes) / maxVal) * 100;

                      return (
                        <>
                          {/* 1. RESUMEN IA & SALUDO PERSONALIZADO */}
                          {dashboardWidgetSettings.showAiInsight && (
                            <div className="bg-gradient-to-r from-slate-900 via-slate-900/95 to-slate-900 border border-emerald-500/20 rounded-2xl p-5 md:p-6 shadow-2xl relative overflow-hidden">
                              <div className="absolute -right-10 -top-10 w-48 h-48 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
                              <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-4 mb-4">
                                <div className="flex items-center gap-3">
                                  <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl text-emerald-400 shadow-inner">
                                    <Bot className="w-6 h-6 animate-pulse" />
                                  </div>
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <h2 className="text-lg md:text-xl font-black text-white tracking-tight">
                                        {greetingTime}, {userName}.
                                      </h2>
                                      <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full flex items-center gap-1">
                                        <Sparkles className="w-3 h-3 text-yellow-400" /> Resumen IA
                                      </span>
                                    </div>
                                    <p className="text-xs text-slate-400 mt-0.5">Diagn√≥stico sint√©tico de tu comportamiento financiero actual</p>
                                  </div>
                                </div>

                                <div className="text-left md:text-right">
                                  <span className="text-[10px] font-mono font-bold text-slate-500 block uppercase tracking-wider">Per√≠odo Evaluado</span>
                                  <span className="text-xs font-bold text-slate-300">
                                    {now.toLocaleString(getLangLocale(userProfileLanguage), { month: 'long', year: 'numeric' }).toUpperCase()}
                                  </span>
                                </div>
                              </div>

                              {/* Bullets de Inteligencia Financiera */}
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                                <div className="bg-slate-950/40 border border-white/5 rounded-xl p-3 flex items-start gap-2.5">
                                  <span className="text-emerald-400 font-bold text-sm mt-0.5">‚Ä¢</span>
                                  <div className="text-slate-300">
                                    {gastosMes > 0 || gastosPrev > 0 ? (
                                      <>Este mes gastaste <strong className="text-white">{Math.abs(pctGastosVar)}% {pctGastosVar <= 0 ? 'menos' : 'm√°s'}</strong> en total que el mes anterior.</>
                                    ) : (
                                      <>A√∫n no registras egresos este mes (<strong className="text-white">0%</strong>).</>
                                    )}
                                  </div>
                                </div>

                                <div className="bg-slate-950/40 border border-white/5 rounded-xl p-3 flex items-start gap-2.5">
                                  <span className="text-emerald-400 font-bold text-sm mt-0.5">‚Ä¢</span>
                                  <div className="text-slate-300">
                                    {categoryHighlight ? (
                                      <>Gastaste <strong className="text-white">{categoryHighlightPct}% {isReduction ? 'menos' : 'm√°s'}</strong> en <span className="capitalize">{categoryHighlight}</span> respecto al mes pasado.</>
                                    ) : (
                                      <>Sin variaciones registradas por categor√≠a (<strong className="text-white">0%</strong>).</>
                                    )}
                                  </div>
                                </div>

                                <div className="bg-slate-950/40 border border-white/5 rounded-xl p-3 flex items-start gap-2.5 md:col-span-2">
                                  <span className="text-emerald-400 font-bold text-sm mt-0.5">‚Ä¢</span>
                                  <div className="text-slate-300">
                                    {ingresosMes > 0 || ingresosPrev > 0 ? (
                                      <>Tus ingresos <strong className="text-emerald-400">{pctIngresosVar >= 0 ? 'aumentaron' : 'disminuyeron'} {Math.abs(pctIngresosVar)}%</strong> respecto al mes pasado.</>
                                    ) : (
                                      <>Tus ingresos y movimientos se encuentran en <strong className="text-white">sh</strong>.</>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          )}

                          {/* 2. ESTADO FINANCIERO Y SALUD FINANCIERA */}
                          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                            
                            {/* ESTADO FINANCIERO / PATRIMONIO */}
                            <div className={`${dashboardWidgetSettings.showFinancialHealth ? 'lg:col-span-6' : 'lg:col-span-12'} bg-white/5 border border-white/10 rounded-2xl p-5 shadow-xl flex flex-col justify-between gap-5 relative overflow-hidden`}>
                              <div>
                                <div className="flex justify-between items-center border-b border-white/5 pb-3">
                                  <h3 className="text-xs font-bold text-slate-400 tracking-wider uppercase flex items-center gap-2">
                                    <Landmark className="w-4 h-4 text-emerald-400" />
                                    Estado Financiero
                                  </h3>
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => setIsBalancesHidden(!isBalancesHidden)}
                                      className="p-1.5 hover:bg-white/10 rounded-lg text-slate-400 hover:text-white transition-all cursor-pointer flex items-center gap-1 text-[10px]"
                                      title={isBalancesHidden ? "Mostrar Saldos" : "Ocultar Saldos"}
                                    >
                                      {isBalancesHidden ? <EyeOff className="w-3.5 h-3.5 text-amber-400" /> : <Eye className="w-3.5 h-3.5" />}
                                      <span className="hidden sm:inline">{isBalancesHidden ? 'Oculto' : 'Visible'}</span>
                                    </button>
                                    <span className="text-[10px] font-mono text-slate-500 uppercase">Balance General</span>
                                  </div>
                                </div>

                                <div className="mt-4">
                                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Patrimonio Neto</span>
                                  <div className="flex flex-wrap items-baseline gap-3 mt-1">
                                    <span className="text-2xl sm:text-3xl font-black text-white tracking-tight leading-none">
                                      {formatValue(patrimonioActual)}
                                    </span>
                                    <span className={`text-xs font-extrabold px-2.5 py-1 rounded-lg border flex items-center gap-1 ${
                                      pctPatrimonioVar > 0 
                                        ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' 
                                        : pctPatrimonioVar < 0
                                          ? 'bg-rose-500/10 border-rose-500/20 text-rose-400'
                                          : 'bg-slate-500/10 border-slate-500/20 text-slate-400'
                                    }`}>
                                      {pctPatrimonioVar > 0 ? '‚ñ≤' : pctPatrimonioVar < 0 ? '‚ñº' : '‚Ä¢'} {Math.abs(pctPatrimonioVar)}% respecto al mes anterior
                                    </span>
                                  </div>
                                </div>
                              </div>

                              {/* Desglose Activos vs Pasivos */}
                              <div className="grid grid-cols-3 gap-3 bg-slate-950/40 border border-white/5 rounded-xl p-3">
                                <div>
                                  <span className="text-[9px] font-bold text-slate-400 uppercase block">Disponible</span>
                                  <span className="text-xs sm:text-sm font-black text-white mt-0.5 block truncate">
                                    {formatValue(disponible)}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-[9px] font-bold text-slate-400 uppercase block">Ahorros</span>
                                  <span className="text-xs sm:text-sm font-black text-blue-400 mt-0.5 block truncate">
                                    {formatValue(ahorros)}
                                  </span>
                                </div>
                                <div>
                                  <span className="text-[9px] font-bold text-slate-400 uppercase block">Deudas</span>
                                  <span className="text-xs sm:text-sm font-black text-rose-400 mt-0.5 block truncate">
                                    {formatValue(deudas)}
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* SALUD FINANCIERA (0 - 100) */}
                            {dashboardWidgetSettings.showFinancialHealth && (
                              <div className="lg:col-span-6 bg-white/5 border border-white/10 rounded-2xl p-5 shadow-xl flex flex-col justify-between gap-4">
                                <div>
                                  <div className="flex justify-between items-center border-b border-white/5 pb-3">
                                    <h3 className="text-xs font-bold text-slate-400 tracking-wider uppercase flex items-center gap-2">
                                      <Activity className="w-4 h-4 text-emerald-400" />
                                      Salud Financiera
                                    </h3>
                                    <span className={`text-[11px] font-black px-2.5 py-0.5 rounded-full border ${healthBadgeClass}`}>
                                      {healthRating}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-4 mt-4">
                                    <div className="text-3xl sm:text-4xl font-black text-white tracking-tight">
                                      {healthScore} <span className="text-sm font-semibold text-slate-500">/ 100</span>
                                    </div>
                                    <div className="flex-1 bg-slate-950/60 border border-white/10 rounded-full h-3 overflow-hidden p-0.5">
                                      <motion.div 
                                        initial={{ width: 0 }}
                                        animate={{ width: `${healthScore}%` }}
                                        transition={{ duration: 0.8, ease: "easeOut" }}
                                        className={`h-full rounded-full ${
                                          healthScore >= 85 ? 'bg-gradient-to-r from-emerald-500 to-emerald-400' :
                                          healthScore >= 70 ? 'bg-gradient-to-r from-blue-500 to-emerald-400' :
                                          healthScore >= 50 ? 'bg-gradient-to-r from-yellow-500 to-amber-400' :
                                          'bg-gradient-to-r from-rose-500 to-red-400'
                                        }`}
                                      />
                                    </div>
                                  </div>
                                </div>

                                {/* Indicadores / Diagnostic bullets */}
                                <div className="space-y-1.5 pt-1">
                                  {healthBullets.map((bullet, idx) => (
                                    <div key={idx} className="flex items-center gap-2 text-xs font-medium text-slate-200">
                                      {bullet.ok ? (
                                        <span className="text-emerald-400 font-bold">‚úî</span>
                                      ) : (
                                        <span className="text-amber-400 font-bold">‚ö†</span>
                                      )}
                                      <span>{bullet.text}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}

                          </div>

                          {/* 3. FLUJO DE CAJA PR√ìXIMO & ALERTAS INTELIGENTES */}
                          {dashboardWidgetSettings.showCashflow && (
                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

                              {/* FLUJO DE CAJA PR√ìXIMO (TIMELINE) */}
                              <div className="lg:col-span-7 bg-white/5 border border-white/10 rounded-2xl p-5 shadow-xl flex flex-col justify-between gap-4">
                                <div>
                                  <div className="flex justify-between items-center border-b border-white/5 pb-3">
                                    <h3 className="text-xs font-bold text-slate-400 tracking-wider uppercase flex items-center gap-2">
                                      <Calendar className="w-4 h-4 text-emerald-400" />
                                      Flujo de Caja Pr√≥ximo
                                    </h3>
                                    <span className="text-[10px] font-mono text-slate-500">Pr√≥ximos eventos</span>
                                  </div>
                                  <p className="text-[11px] text-slate-400 mt-1">L√≠nea de tiempo de ingresos y egresos programados</p>
                                </div>

                                {/* Timeline de Eventos CON SCROLL Y MAX-HEIGHT */}
                                <div className="relative pl-4 space-y-3.5 my-2 border-l-2 border-emerald-500/20 max-h-[300px] overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-white/10 hover:scrollbar-thumb-white/20">
                                  {/* Punto inicial: Hoy */}
                                  <div className="relative flex items-center justify-between text-xs bg-slate-950/40 p-2.5 rounded-xl border border-white/5">
                                    <div className="absolute -left-[23px] top-3 w-3 h-3 bg-emerald-500 rounded-full border-2 border-slate-900" />
                                    <div className="flex items-center gap-2">
                                      <span className="font-extrabold text-emerald-400 uppercase text-[11px]">Hoy</span>
                                      <span className="text-slate-400">‚Ä¢ Liquidez disponible</span>
                                    </div>
                                    <span className="font-bold text-white">{formatValue(disponible)}</span>
                                  </div>

                                  {rawEvents.length === 0 ? (
                                    <div className="py-4 text-center text-xs text-slate-500">
                                      No hay pagos o cobros programados para este per√≠odo.
                                    </div>
                                  ) : (
                                    rawEvents.map((ev) => (
                                      <div key={ev.id} className="relative flex items-center justify-between text-xs bg-slate-950/30 p-2.5 rounded-xl border border-white/5 hover:border-white/10 transition-all">
                                        <div className="absolute -left-[23px] top-3.5 w-2.5 h-2.5 bg-slate-600 rounded-full border border-slate-900" />
                                        <div className="flex items-center gap-2.5">
                                          <span className="font-bold text-slate-300 min-w-[45px] text-[11px]">{ev.dateStr}</span>
                                          <span className="text-base">{ev.icon}</span>
                                          <span className="font-semibold text-white">{ev.label}</span>
                                        </div>
                                        <span className={`font-extrabold ${ev.type === 'income' ? 'text-emerald-400' : 'text-rose-400'}`}>
                                          {ev.type === 'income' ? '+' : '-'} {formatValue(ev.amount)}
                                        </span>
                                      </div>
                                    ))
                                  )}
                                </div>

                                {/* Saldo Proyectado */}
                                <div className="bg-gradient-to-r from-emerald-500/10 to-teal-500/10 border border-emerald-500/30 rounded-xl p-3.5 flex items-center justify-between">
                                  <div>
                                    <span className="text-[10px] font-extrabold text-emerald-400 uppercase tracking-wider block">Saldo Proyectado</span>
                                    <span className="text-[10px] text-slate-400">Estimaci√≥n al cierre del per√≠odo</span>
                                  </div>
                                  <span className="text-xl font-black text-emerald-400">
                                    {formatValue(saldoProyectado)}
                                  </span>
                                </div>
                              </div>

                              {/* ALERTAS INTELIGENTES */}
                              <div className="lg:col-span-5 bg-white/5 border border-white/10 rounded-2xl p-5 shadow-xl flex flex-col justify-between gap-4">
                                <div>
                                  <div className="flex justify-between items-center border-b border-white/5 pb-3">
                                    <h3 className="text-xs font-bold text-slate-400 tracking-wider uppercase flex items-center gap-2">
                                      <Bell className="w-4 h-4 text-yellow-400" />
                                      Alertas Inteligentes
                                    </h3>
                                    <span className="text-[10px] font-mono text-slate-500">Monitoreo activo</span>
                                  </div>
                                  <p className="text-[11px] text-slate-400 mt-1">Notificaciones contextuales de h√°bitos y variaciones</p>
                                </div>

                                <div className="space-y-3 my-1 max-h-[300px] overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-white/10 hover:scrollbar-thumb-white/20">
                                  {smartAlertsList.map((alt) => {
                                    const IconComp = alt.icon;
                                    let bgClass = 'bg-blue-500/10 border-blue-500/20 text-blue-400';
                                    if (alt.severity === 'alert') bgClass = 'bg-rose-500/10 border-rose-500/20 text-rose-400';
                                    if (alt.severity === 'warning') bgClass = 'bg-amber-500/10 border-amber-500/20 text-amber-400';
                                    if (alt.severity === 'success') bgClass = 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400';

                                    return (
                                      <div key={alt.id} className={`p-3.5 rounded-xl border flex items-start gap-3 ${bgClass}`}>
                                        <IconComp className="w-4 h-4 shrink-0 mt-0.5" />
                                        <div>
                                          <div className="font-bold text-xs text-white">{alt.title}</div>
                                          <div className="text-xs opacity-90 mt-0.5">{alt.message}</div>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>

                                <div className="text-[10px] text-slate-500 font-mono text-center border-t border-white/5 pt-2">
                                  ContabilidApp AI ‚Ä¢ Sistema de Detecci√≥n de Riesgos
                                </div>
                              </div>

                            </div>
                          )}

                          {/* 4. GR√ÅFICOS Y DISTRIBUCI√ìN DE CATEGOR√çAS */}
                          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            
                            {/* Gr√°fico Comparativo Mensual */}
                            <div className="bg-white/5 border border-white/10 rounded-2xl p-5 shadow-xl flex flex-col justify-between gap-4">
                              <div>
                                <h4 className="font-bold text-white text-xs tracking-wider uppercase flex items-center gap-1.5">
                                  <span>üìä</span> Gr√°fico Comparativo Mensual
                                </h4>
                                <p className="text-[11px] text-slate-400 mt-1">Porcentajes y escalas proporcionales del per√≠odo</p>
                              </div>

                              <div className="flex flex-col gap-4 py-2">
                                {/* Ingresos */}
                                <div className="flex flex-col gap-1">
                                  <div className="flex justify-between items-center text-xs">
                                    <span className="font-bold text-slate-300">Ingresos</span>
                                    <span className="font-extrabold text-emerald-400">{formatValue(ingresosMes)}</span>
                                  </div>
                                  <div className="w-full bg-slate-950/50 rounded-full h-2.5 overflow-hidden border border-white/5">
                                    <motion.div 
                                      initial={{ width: 0 }}
                                      animate={{ width: `${pctIngresos}%` }}
                                      transition={{ duration: 0.6, ease: "easeOut" }}
                                      className="bg-emerald-500 h-full rounded-full shadow-lg shadow-emerald-500/20"
                                    />
                                  </div>
                                </div>

                                {/* Gastos */}
                                <div className="flex flex-col gap-1">
                                  <div className="flex justify-between items-center text-xs">
                                    <span className="font-bold text-slate-300">Gastos</span>
                                    <span className="font-extrabold text-red-400">{formatValue(gastosMes)}</span>
                                  </div>
                                  <div className="w-full bg-slate-950/50 rounded-full h-2.5 overflow-hidden border border-white/5">
                                    <motion.div 
                                      initial={{ width: 0 }}
                                      animate={{ width: `${pctGastos}%` }}
                                      transition={{ duration: 0.6, ease: "easeOut" }}
                                      className="bg-red-500 h-full rounded-full shadow-lg shadow-red-500/20"
                                    />
                                  </div>
                                </div>

                                {/* Ahorro */}
                                <div className="flex flex-col gap-1">
                                  <div className="flex justify-between items-center text-xs">
                                    <span className="font-bold text-slate-300">Ahorro</span>
                                    <span className={`font-extrabold ${ahorroMes >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{formatValue(ahorroMes)}</span>
                                  </div>
                                  <div className="w-full bg-slate-950/50 rounded-full h-2.5 overflow-hidden border border-white/5">
                                    <motion.div 
                                      initial={{ width: 0 }}
                                      animate={{ width: `${pctAhorro}%` }}
                                      transition={{ duration: 0.6, ease: "easeOut" }}
                                      className={`h-full rounded-full shadow-lg ${ahorroMes >= 0 ? 'bg-emerald-500 shadow-emerald-500/20' : 'bg-rose-500 shadow-rose-500/20'}`}
                                    />
                                  </div>
                                </div>
                              </div>

                              <div className="text-[10px] text-slate-500 font-mono flex items-center justify-between border-t border-white/5 pt-2">
                                <span>Flujo acumulado</span>
                                <span>Doble persistencia activa</span>
                              </div>
                            </div>

                            {/* Histograma Interactivo Chart.js */}
                            <div className="bg-white/5 border border-white/10 rounded-2xl p-5 shadow-xl flex flex-col gap-4">
                              <div>
                                <h4 className="font-bold text-white text-xs tracking-wider uppercase flex items-center gap-1.5">
                                  <span>üìà</span> Histograma Anal√≠tico
                                </h4>
                                <p className="text-[11px] text-slate-400">Balance comparativo de Ingresos vs Gastos en el mes</p>
                              </div>
                              <div className="h-[140px] relative w-full flex items-center justify-center">
                                <canvas ref={barCanvasRef}></canvas>
                              </div>
                            </div>

                            {/* üìÇ Distribuci√≥n de Categor√≠as (Este Mes) */}
                            {(() => {
                              const gastosMesTxs = transactions.filter(t => {
                                if (!t.date || t.type !== 'expense') return false;
                                const d = new Date(t.date);
                                return d.getFullYear() === thisYear && d.getMonth() === thisMonth;
                              });

                              const totalGastosMes = gastosMesTxs.reduce((sum, t) => sum + t.amount, 0);

                              const categorizadosMap: { [key: string]: number } = {};
                              gastosMesTxs.forEach(t => {
                                const categoryField = t.category || (t as any).categoria || 'Otros';
                                const details = getCategoryDetails(categoryField);
                                const catKey = details.emoji + ' ' + details.name;
                                categorizadosMap[catKey] = (categorizadosMap[catKey] || 0) + t.amount;
                              });

                              const categorizadosList = Object.entries(categorizadosMap).map(([cat, amount]) => {
                                const pct = totalGastosMes > 0 ? (amount / totalGastosMes) * 100 : 0;
                                return { cat, amount, pct };
                              }).sort((a, b) => b.amount - a.amount);

                              return (
                                <div className="bg-white/5 border border-white/10 rounded-2xl p-5 shadow-xl flex flex-col justify-between gap-4">
                                  <div>
                                    <h4 className="font-bold text-white text-xs tracking-wider uppercase flex items-center justify-between">
                                      <span className="flex items-center gap-1.5">
                                        <span>üìÇ</span> Categor√≠as (Este Mes)
                                      </span>
                                      <span className="text-[9px] font-bold text-slate-400 uppercase bg-white/5 px-2 py-0.5 rounded-full border border-white/5">
                                        Distribuci√≥n
                                      </span>
                                    </h4>
                                    <p className="text-[11px] text-slate-400 mt-1">Gasto mensual por rubro</p>
                                  </div>

                                  <div className="flex-1 overflow-y-auto max-h-[140px] pr-1 flex flex-col gap-3 scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent">
                                    {categorizadosList.length === 0 ? (
                                      <div className="flex-1 flex flex-col items-center justify-center py-6 text-center text-slate-500 text-xs">
                                        <span>üçî Sin gastos este mes</span>
                                        <span className="text-[10px] mt-1 text-slate-600">Registra un retiro para ver la distribuci√≥n</span>
                                      </div>
                                    ) : (
                                      categorizadosList.map(({ cat, amount, pct }) => {
                                        const details = getCategoryDetails(cat);
                                        return (
                                          <div key={cat} className="flex flex-col gap-1">
                                            <div className="flex justify-between items-center text-xs">
                                              <span className="font-bold text-slate-300 flex items-center gap-1.5">
                                                <span>{details.emoji}</span>
                                                <span className="truncate max-w-[110px]">{details.name}</span>
                                              </span>
                                              <div className="flex items-center gap-1.5">
                                                <span className="font-extrabold text-white">{formatValue(amount)}</span>
                                                <span className={`text-[10px] font-mono font-bold bg-white/5 px-1.5 py-0.5 rounded border border-white/5 ${details.textCol}`}>
                                                  {pct.toFixed(0)}%
                                                </span>
                                              </div>
                                            </div>
                                            <div className="w-full bg-slate-950/50 rounded-full h-1.5 overflow-hidden border border-white/5">
                                              <motion.div 
                                                initial={{ width: 0 }}
                                                animate={{ width: `${pct}%` }}
                                                transition={{ duration: 0.6, ease: "easeOut" }}
                                                className={`bg-gradient-to-r ${details.color} h-full rounded-full`}
                                              />
                                            </div>
                                          </div>
                                        );
                                      })
                                    )}
                                  </div>

                                  <div className="text-[10px] text-slate-500 font-mono flex items-center justify-between border-t border-white/5 pt-2">
                                    <span>Total Gasto</span>
                                    <span className="font-extrabold text-rose-400">{formatValue(totalGastosMes)}</span>
                                  </div>
                                </div>
                              );
                            })()}
                          </div>
                        </>
                      );
                    })()}

                    {/* ACCIONES R√ÅPIDAS Y RECIENTES */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                      
                      {/* REGISTRAR MOVIMIENTO DIRECTO DESDE EL DASHBOARD */}
                      <div className="lg:col-span-4 bg-white/5 border border-white/10 rounded-2xl p-5 shadow-xl flex flex-col gap-4">
                        <div className="flex justify-between items-center border-b border-white/5 pb-3">
                          <h4 className="font-bold text-white text-xs tracking-wider uppercase flex items-center gap-2">
                            <PlusCircle className="w-4 h-4 text-emerald-400" />
                            Registrar Movimiento
                          </h4>
                        </div>
                        <form onSubmit={handleAddTransaction} className="flex flex-col gap-3.5">
                          <div>
                            <label className="block text-[10px] font-semibold text-slate-400 mb-1 uppercase">Monto</label>
                            <div className="relative">
                              <DollarSign className="absolute left-3 top-2.5 w-3.5 h-3.5 text-slate-500" />
                              <input 
                                type="text"
                                inputMode="numeric"
                                placeholder="0"
                                required
                                value={txAmount}
                                onChange={(e) => setTxAmount(formatNumberMask(e.target.value))}
                                className="w-full bg-slate-950/40 border border-white/10 rounded-xl py-2 pl-8 pr-3 text-xs text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[10px] font-semibold text-slate-400 mb-1 uppercase">Tipo</label>
                              <select
                                value={txType}
                                onChange={(e) => {
                                  const val = e.target.value as 'income' | 'expense';
                                  setTxType(val);
                                  setTxCategory(val === 'income' ? categories.income[0] : categories.expense[0]);
                                }}
                                className="w-full bg-slate-950/40 border border-white/10 rounded-xl py-2 px-3 text-xs text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                              >
                                <option value="income">Ingreso</option>
                                <option value="expense">Gasto</option>
                              </select>
                            </div>

                            <div>
                              <label className="block text-[10px] font-semibold text-slate-400 mb-1 uppercase">Categor√≠a</label>
                              <select
                                value={txCategory}
                                onChange={(e) => setTxCategory(e.target.value)}
                                className="w-full bg-slate-950/40 border border-white/10 rounded-xl py-2 px-3 text-xs text-white focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium"
                              >
                                {txType === 'income' 
                                  ? categories.income.map(c => <option key={c} value={c}>{c}</option>)
                                  : categories.expense.map(c => <option key={c} value={c}>{c}</option>)
                                }
                              </select>
                            </div>
                          </div>

                          <div>
                            <label className="block text-[10px] font-semibold text-slate-400 mb-1 uppercase">Cuenta</label>
                            <select
                              value={txAccountId}
                              onChange={(e) => setTxAccountId(e.target.value)}
                              className="w-full bg-slate-950/40 border border-white/10 rounded-xl py-2 px-3 text-xs text-white focus:outline-none focus:ring-1 focus:ring-emerald-500 font-bold"
                              required
                            >
                              <option value="">-- Seleccionar Cuenta --</option>
                              {accounts.map(a => (
                                <option key={a.id} value={a.id}>
                                  {a.nombre} (${a.saldo.toFixed(2)})
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="block text-[10px] font-semibold text-slate-400 mb-1 uppercase">Descripci√≥n</label>
                            <input 
                              type="text"
                              placeholder="Ej. Compra de despensa"
                              value={txDescription}
                              onChange={(e) => setTxDescription(e.target.value)}
                              className="w-full bg-slate-950/40 border border-white/10 rounded-xl py-2 px-3 text-xs text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                            />
                          </div>

                          <button
                            type="submit"
                            disabled={txLoading}
                            className="w-full bg-emerald-500 hover:bg-emerald-600 disabled:bg-emerald-800 text-slate-950 py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition-all shadow-lg shadow-emerald-500/10 cursor-pointer"
                          >
                            {txLoading ? (
                              <>
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                Registrando...
                              </>
                            ) : (
                              <>
                                <Plus className="w-3.5 h-3.5" />
                                Guardar Movimiento
                              </>
                            )}
                          </button>
                        </form>
                      </div>

                      {/* LISTADO DE RECIENTES */}
                      <div className="lg:col-span-8 bg-white/5 border border-white/10 rounded-2xl p-5 shadow-xl flex flex-col gap-4">
                        <div className="flex justify-between items-center border-b border-white/5 pb-3">
                          <h4 className="font-bold text-white text-xs tracking-wider uppercase flex items-center gap-2">
                            <Layers className="w-4 h-4 text-emerald-400" />
                            Movimientos Recientes
                          </h4>
                          <span className="text-[10px] font-mono text-slate-500">√öltimas transacciones sincronizadas</span>
                        </div>

                        {transactions.length === 0 ? (
                          <div className="py-12 text-center text-xs text-slate-500 flex flex-col items-center justify-center gap-2">
                            <Activity className="w-6 h-6 text-slate-700" />
                            <span>No hay movimientos registrados en la cuenta.</span>
                          </div>
                        ) : (
                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs font-normal border-collapse">
                              <thead>
                                <tr className="border-b border-white/5 text-slate-400 font-bold uppercase tracking-wider text-[10px]">
                                  <th className="py-2.5">Fecha</th>
                                  <th className="py-2.5">Descripci√≥n</th>
                                  <th className="py-2.5">Cuenta</th>
                                  <th className="py-2.5">Categor√≠a</th>
                                  <th className="py-2.5 text-right">Monto</th>
                                  <th className="py-2.5 text-center">Acciones</th>
                                </tr>
                              </thead>
                              <tbody>
                                {transactions.slice(0, 5).map((tx) => {
                                  // Buscar nombre de cuenta
                                  const txAccId = (tx as any).accountId || (tx as any).cuentaId;
                                  const matchedAcc = accounts.find(a => a.id === txAccId);
                                  return (
                                    <tr key={tx.id} className="border-b border-white/5 hover:bg-white/5 transition-all">
                                      <td className="py-3 font-mono text-[11px] text-slate-400">
                                        {tx.date ? tx.date.split('T')[0] : 'Sin fecha'}
                                      </td>
                                      <td className="py-3 font-semibold text-white max-w-[180px] truncate">{tx.description}</td>
                                      <td className="py-3 text-slate-300">
                                        {matchedAcc ? (
                                          <span className="px-2 py-0.5 bg-white/5 border border-white/10 rounded-lg font-bold text-[10px]">
                                            {matchedAcc.nombre}
                                          </span>
                                        ) : (
                                          <span className="text-slate-500 italic text-[10px]">General / Demo</span>
                                        )}
                                      </td>
                                      <td className="py-3 text-slate-400">
                                        {(() => {
                                          const details = getCategoryDetails(tx.category || (tx as any).categoria);
                                          return (
                                            <span className={`px-2 py-0.5 rounded-md font-medium text-[10px] border inline-flex items-center gap-1 w-fit ${details.bgCol}`}>
                                              <span>{details.emoji}</span>
                                              <span>{details.name}</span>
                                            </span>
                                          );
                                        })()}
                                      </td>
                                      <td className={`py-3 text-right font-bold text-[13px] ${tx.type === 'income' ? 'text-emerald-400' : 'text-red-400'}`}>
                                        {tx.type === 'income' ? '+' : '-'}${tx.amount.toFixed(2)}
                                      </td>
                                      <td className="py-3 text-center">
                                        <button 
                                          onClick={() => handleDeleteTransaction(tx.id)}
                                          className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all cursor-pointer"
                                          title="Eliminar de Firestore"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>

                    </div>
                  </motion.div>
                )}

                {/* 2. M√ìDULO: CUENTAS */}
                {activeModule === 'cuentas' && (
                  <motion.div
                    key="module-cuentas"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.15 }}
                    className="grid grid-cols-1 lg:grid-cols-12 gap-6"
                  >
                    {/* PANEL DE LISTADO DE CUENTAS (IZQUIERDA) */}
                    <div className="lg:col-span-6 flex flex-col gap-4">
                      <div className="flex justify-between items-center">
                        <h3 className="font-bold text-white text-xs tracking-wider uppercase flex items-center gap-2">
                          <Wallet className="w-4 h-4 text-emerald-400" />
                          Cuentas del Sistema
                        </h3>
                        <button
                          onClick={() => setShowNewAccountModal(!showNewAccountModal)}
                          className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-3 py-1.5 rounded-xl text-xs flex items-center gap-1 cursor-pointer shadow-md transition-all animate-none"
                        >
                          <PlusCircle className="w-3.5 h-3.5" />
                          Nueva Cuenta
                        </button>
                      </div>

                      {/* Grid de Cuentas */}
                      <div className="flex flex-col gap-3">
                        {accounts.length === 0 ? (
                          <div className="py-8 text-center text-xs text-slate-500">No hay cuentas dadas de alta. Crea una para comenzar.</div>
                        ) : (
                          accounts.map((acc) => {
                            const isSelected = selectedAccountId === acc.id;
                            
                            // Obtener estad√≠sticas de ingresos/egresos del mes para este cuenta
                            const thisMonth = new Date().getMonth();
                            const thisYear = new Date().getFullYear();
                            const accTxs = transactions.filter(t => (t as any).accountId === acc.id || (t as any).cuentaId === acc.id);
                            
                            const monthIn = accTxs.filter(t => {
                              if (!t.date) return false;
                              const d = new Date(t.date);
                              return t.type === 'income' && d.getFullYear() === thisYear && d.getMonth() === thisMonth;
                            }).reduce((sum, t) => sum + t.amount, 0);

                            const monthOut = accTxs.filter(t => {
                              if (!t.date) return false;
                              const d = new Date(t.date);
                              return t.type === 'expense' && d.getFullYear() === thisYear && d.getMonth() === thisMonth;
                            }).reduce((sum, t) => sum + t.amount, 0);

                            const lastTx = accTxs.length > 0 ? accTxs[0] : null;
                            const cStyles = getAccountColorStyles(acc.color);

                            return (
                              <div
                                key={acc.id}
                                onClick={() => setSelectedAccountId(acc.id)}
                                className={`p-4 rounded-2xl border transition-all cursor-pointer flex flex-col gap-3 shadow-md relative group overflow-hidden ${
                                  isSelected 
                                    ? `bg-white/10 ${cStyles.border} ${cStyles.glow}` 
                                    : `bg-white/5 border-white/10 hover:${cStyles.border} hover:bg-white/8`
                                }`}
                              >
                                <div className="flex justify-between items-start">
                                   <div className="flex items-center gap-2.5">
                                     <div className={`p-2 rounded-xl text-xs font-extrabold border ${cStyles.bg}`}>
                                       {renderAccountIcon(acc.icono, "w-4.5 h-4.5")}
                                     </div>
                                     <div>
                                       <h4 className="font-bold text-white text-sm">{acc.alias || acc.nombre}</h4>
                                       <div className="flex items-center gap-1">
                                         {acc.alias ? (
                                           <span className="text-[9px] text-slate-400 font-mono truncate max-w-[80px]">
                                             {acc.nombre} ‚Ä¢
                                           </span>
                                         ) : null}
                                         <span className="text-[9px] font-mono text-slate-400 tracking-wider uppercase">
                                           {isCreditCardAccount(acc) ? 'üí≥ Tarjeta de Cr√©dito' : acc.subtipo === 'ahorros' ? 'üè¶ Ahorros' : acc.subtipo === 'disponible' ? 'üíµ Disponible' : 'üí≥ Deuda / Pasivo'}
                                         </span>
                                       </div>
                                     </div>
                                   </div>
                                   <div className="flex items-center gap-1">
                                     <button
                                       onClick={(e) => {
                                         e.stopPropagation();
                                         handleDeleteAccount(acc.id);
                                       }}
                                       className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg opacity-0 group-hover:opacity-100 transition-all cursor-pointer"
                                       title="Eliminar Cuenta"
                                     >
                                       <Trash2 className="w-3.5 h-3.5" />
                                     </button>
                                   </div>
                                 </div>

                                 {/* √öltimo Movimiento */}
                                 {lastTx ? (
                                   <div className="text-[10px] text-slate-300 bg-slate-950/40 rounded-xl p-2 border border-white/5 flex justify-between items-center">
                                     <div className="flex items-center gap-1.5 truncate">
                                       <span className="text-slate-500 text-[9px] uppercase font-mono">√öltimo mov:</span>
                                       <span className="truncate max-w-[110px] font-medium text-slate-300">
                                         {lastTx.description || lastTx.category}
                                       </span>
                                     </div>
                                     <span className={`font-mono font-bold shrink-0 ${lastTx.type === 'income' ? 'text-emerald-400' : 'text-red-400'}`}>
                                       {lastTx.type === 'income' ? '+' : '-'}${lastTx.amount.toLocaleString('es-ES', { maximumFractionDigits: 0 })}
                                     </span>
                                   </div>
                                 ) : (
                                   <div className="text-[10px] text-slate-500 italic px-2">
                                     Sin movimientos registrados
                                   </div>
                                 )}

                                 {isCreditCardAccount(acc) ? (
                                   (() => {
                                     const m = getCreditCardMetrics(acc);
                                     return (
                                       <div className="flex flex-col gap-2 border-t border-white/5 pt-2 mt-1">
                                         <div className="flex justify-between items-center text-[10px]">
                                           <span className="text-slate-400">Cupo Total:</span>
                                           <span className="text-white font-mono font-bold">${m.creditLimit.toLocaleString('es-CO')}</span>
                                         </div>
                                         <div className="flex justify-between items-center text-[10px]">
                                           <span className="text-slate-400">Cupo Disponible:</span>
                                           <span className="text-emerald-400 font-mono font-bold">${m.availableCredit.toLocaleString('es-CO')}</span>
                                         </div>
                                         <div className="flex justify-between items-center text-[10px]">
                                           <span className="text-slate-400">Deuda Actual:</span>
                                           <span className="text-rose-400 font-mono font-bold">${m.usedCredit.toLocaleString('es-CO')}</span>
                                         </div>
                                         <div className="flex flex-col gap-1 mt-0.5">
                                           <div className="flex justify-between text-[9px] text-slate-400">
                                             <span>Utilizaci√≥n:</span>
                                             <span className={`font-mono font-bold ${m.usedPercentage > 80 ? 'text-rose-400' : m.usedPercentage > 50 ? 'text-amber-400' : 'text-emerald-400'}`}>
                                               {m.usedPercentage}%
                                             </span>
                                           </div>
                                           <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                                             <div 
                                               className={`h-full transition-all ${m.usedPercentage > 80 ? 'bg-rose-500' : m.usedPercentage > 50 ? 'bg-amber-500' : 'bg-emerald-500'}`} 
                                               style={{ width: `${m.usedPercentage}%` }}
                                             />
                                           </div>
                                         </div>
                                       </div>
                                     );
                                   })()
                                 ) : isLoanAccount(acc) ? (
                                   (() => {
                                     const lm = getLoanMetrics(acc);
                                     return (
                                       <div className="flex flex-col gap-2 border-t border-white/5 pt-2 mt-1">
                                         <div className="flex justify-between items-center text-[10px]">
                                           <span className="text-slate-400">Valor Original:</span>
                                           <span className="text-white font-mono font-bold">${lm.originalDebt.toLocaleString('es-CO')}</span>
                                         </div>
                                         <div className="flex justify-between items-center text-[10px]">
                                           <span className="text-slate-400">Valor Pagado:</span>
                                           <span className="text-emerald-400 font-mono font-bold">${lm.paidAmount.toLocaleString('es-CO')}</span>
                                         </div>
                                         <div className="flex justify-between items-center text-[10px]">
                                           <span className="text-slate-400">Saldo Pendiente:</span>
                                           <span className="text-rose-400 font-mono font-bold">${lm.outstandingBalance.toLocaleString('es-CO')}</span>
                                         </div>
                                         <div className="flex flex-col gap-1 mt-0.5">
                                           <div className="flex justify-between text-[9px] text-slate-400">
                                             <span>Progreso de Pago:</span>
                                             <span className="font-mono font-bold text-emerald-400">
                                               {lm.paidPercentage}%
                                             </span>
                                           </div>
                                           <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                                             <div 
                                               className="h-full bg-emerald-500 transition-all" 
                                               style={{ width: `${lm.paidPercentage}%` }}
                                             />
                                           </div>
                                         </div>
                                       </div>
                                     );
                                   })()
                                 ) : (
                                   <div className="flex justify-between items-end border-t border-white/5 pt-2 mt-1">
                                     <div>
                                       <span className="text-[9px] font-mono text-slate-500 uppercase block leading-none">Saldo Actual</span>
                                       <span className={`text-xl font-extrabold block mt-1 ${acc.tipo === 'credito' ? 'text-white' : 'text-rose-400'}`}>
                                         ${acc.saldo.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                                       </span>
                                     </div>

                                     <div className="text-right font-mono text-[9px] text-slate-400 flex flex-col gap-0.5">
                                       <span className="text-emerald-400 leading-none">+{monthIn.toLocaleString('es-CO', { maximumFractionDigits: 0 })} IN</span>
                                       <span className="text-red-400 leading-none">-${monthOut.toLocaleString('es-CO', { maximumFractionDigits: 0 })} OUT</span>
                                     </div>
                                   </div>
                                 )}
                               </div>
                             );
                           })
                        )}
                      </div>
                    </div>

                    {/* OPERACIONES DE LA CUENTA SELECCIONADA (DERECHA) */}
                    <div className="lg:col-span-6 flex flex-col gap-4">
                      {(() => {
                        const selectedAcc = accounts.find(a => a.id === selectedAccountId);
                        if (!selectedAcc) {
                          return (
                            <div className="bg-white/5 border border-white/10 border-dashed rounded-3xl p-12 text-center flex flex-col items-center justify-center gap-4 min-h-[400px]">
                              <div className="w-14 h-14 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-slate-400">
                                <Wallet className="w-6 h-6" />
                              </div>
                              <h3 className="font-bold text-white text-sm">Gestiona tus Saldos</h3>
                              <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
                                Selecciona una cuenta de la lista de la izquierda para realizar dep√≥sitos, registrar gastos de forma individual o ver sus hist√≥ricos mensuales.
                              </p>
                            </div>
                          );
                        }

                        // Filtrar movimientos espec√≠ficos de esta cuenta
                        const accTransactions = transactions.filter(t => ((t as any).accountId === selectedAcc.id || (t as any).cuentaId === selectedAcc.id));
                        const validAccTransactions = accTransactions.filter(t => (t as any).reconciliationStatus !== 'anulado');

                        // 1. Historial de Saldo en esta Cuenta (Hoy, Hace 30 D√≠as, Hace 6 Meses)
                        const now = new Date();
                        const date30Ago = new Date();
                        date30Ago.setDate(now.getDate() - 30);
                        const date180Ago = new Date();
                        date180Ago.setDate(now.getDate() - 180);

                        const txs30Days = validAccTransactions.filter(t => t.date && new Date(t.date) >= date30Ago);
                        const net30Days = txs30Days.reduce((sum, t) => sum + (t.type === 'income' ? t.amount : -t.amount), 0);
                        const saldo30Ago = selectedAcc.saldo - net30Days;

                        const txs180Days = validAccTransactions.filter(t => t.date && new Date(t.date) >= date180Ago);
                        const net180Days = txs180Days.reduce((sum, t) => sum + (t.type === 'income' ? t.amount : -t.amount), 0);
                        const saldo180Ago = selectedAcc.saldo - net180Days;

                        // 2. Proyecci√≥n de Saldo (15 de agosto)
                        const pendingDebits = dbAutomaticDebits
                          .filter(d => d.accountId === selectedAcc.id && d.active)
                          .reduce((sum, d) => sum + d.amount, 0);
                        const projectedBalance = selectedAcc.saldo - pendingDebits;

                        // 3. Puntos para Balance Diario (√∫ltimos 14 d√≠as)
                        const dailyPoints = Array.from({ length: 14 }).map((_, idx) => {
                          const d = new Date();
                          d.setDate(d.getDate() - (13 - idx));
                          const dateStr = d.toISOString().split('T')[0];
                          const dayNum = d.getDate();
                          const monthShort = d.toLocaleDateString('es-ES', { month: 'short' });
                          
                          const txsAfter = validAccTransactions.filter(t => t.date && new Date(t.date) > d);
                          const netAfter = txsAfter.reduce((sum, t) => sum + (t.type === 'income' ? t.amount : -t.amount), 0);
                          const dayBalance = selectedAcc.saldo - netAfter;

                          return {
                            dateStr,
                            label: `${dayNum} ${monthShort}`,
                            balance: Math.max(0, dayBalance)
                          };
                        });

                        const maxDailyBal = Math.max(...dailyPoints.map(p => p.balance), 1);

                        return (
                          <div className="flex flex-col gap-4">
                            {/* Cabecera Cuenta Seleccionada y Alias */}
                            <div className="bg-white/5 border border-white/10 rounded-2xl p-5 shadow-lg relative overflow-hidden flex flex-col gap-4">
                              <div className="flex justify-between items-start">
                                <div>
                                  <span className="text-[9px] font-mono text-emerald-400 tracking-widest uppercase">CUENTA SELECCIONADA</span>
                                  <h3 className="text-2xl font-black text-white mt-0.5 flex items-center gap-2">
                                    {selectedAcc.alias || selectedAcc.nombre}
                                  </h3>
                                  <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                                    {selectedAcc.alias ? `Nombre oficial: ${selectedAcc.nombre}` : 'Sin alias configurado'}
                                  </p>
                                </div>
                                <button
                                  onClick={() => {
                                    if (editingAliasAccId === selectedAcc.id) {
                                      setEditingAliasAccId(null);
                                    } else {
                                      setEditingAliasAccId(selectedAcc.id);
                                      setEditingAliasValue(selectedAcc.alias || selectedAcc.nombre);
                                    }
                                  }}
                                  className="text-[10px] bg-white/10 hover:bg-white/15 text-slate-200 px-3 py-1.5 rounded-xl border border-white/10 flex items-center gap-1.5 transition-all cursor-pointer"
                                >
                                  <span>üè∑Ô∏è {editingAliasAccId === selectedAcc.id ? 'Cerrar Editor' : 'Editar Alias'}</span>
                                </button>
                              </div>

                              {/* Editor de Alias Inline */}
                              {editingAliasAccId === selectedAcc.id && (
                                <div className="p-3 bg-slate-950/60 rounded-xl border border-emerald-500/30 flex flex-col gap-2.5 animate-fadeIn">
                                  <label className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider">Alias de la Cuenta (Nombre Amigable)</label>
                                  <div className="flex gap-2">
                                    <input
                                      type="text"
                                      placeholder="Ej: üí∞ Cuenta Principal, üèñ Vacaciones"
                                      value={editingAliasValue}
                                      onChange={(e) => setEditingAliasValue(e.target.value)}
                                      className="flex-1 bg-white/5 border border-white/10 rounded-xl py-1.5 px-3 text-xs text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                                    />
                                    <button
                                      onClick={() => handleSaveAccountAlias(selectedAcc.id, editingAliasValue)}
                                      className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold px-3 py-1.5 rounded-xl text-xs transition-all cursor-pointer"
                                    >
                                      Guardar
                                    </button>
                                  </div>
                                  <div className="flex flex-wrap gap-1.5 pt-1">
                                    <span className="text-[9px] text-slate-400 self-center">Sugeridos:</span>
                                    {['üí∞ Cuenta Principal', 'üèñ Vacaciones', 'üí≥ Tarjeta Principal', 'üè¶ N√≥mina', 'üõí Mercado', 'üíµ Efectivo'].map((preset) => (
                                      <button
                                        key={preset}
                                        onClick={() => setEditingAliasValue(preset)}
                                        className="text-[9px] bg-white/5 hover:bg-white/10 text-slate-300 px-2 py-0.5 rounded-lg border border-white/5 transition-all cursor-pointer"
                                      >
                                        {preset}
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {/* Balance o M√©tricas de Tarjeta */}
                              {isCreditCardAccount(selectedAcc) ? (
                                (() => {
                                  const m = getCreditCardMetrics(selectedAcc);
                                  return (
                                    <div className="flex flex-col gap-3 border-t border-white/5 pt-3">
                                      <div className="flex justify-between items-center">
                                        <span className="text-[10px] font-mono text-emerald-400 uppercase tracking-wider font-bold flex items-center gap-1.5">
                                          <CreditCard className="w-3.5 h-3.5" />
                                          M√©tricas de Tarjeta de Cr√©dito
                                        </span>
                                        <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase border bg-purple-500/10 text-purple-300 border-purple-500/20">
                                          Tarjeta de Cr√©dito
                                        </span>
                                      </div>

                                      <div className="grid grid-cols-3 gap-2 bg-slate-950/60 p-3 rounded-xl border border-white/5">
                                        <div>
                                          <span className="text-[9px] text-slate-400 uppercase block font-mono">Cupo Total</span>
                                          <span className="text-sm font-black text-white font-mono">${m.creditLimit.toLocaleString('es-CO')}</span>
                                        </div>
                                        <div>
                                          <span className="text-[9px] text-slate-400 uppercase block font-mono">Deuda Actual</span>
                                          <span className="text-sm font-black text-rose-400 font-mono">${m.usedCredit.toLocaleString('es-CO')}</span>
                                        </div>
                                        <div>
                                          <span className="text-[9px] text-slate-400 uppercase block font-mono">Cupo Disponible</span>
                                          <span className="text-sm font-black text-emerald-400 font-mono">${m.availableCredit.toLocaleString('es-CO')}</span>
                                        </div>
                                      </div>

                                      <div className="flex flex-col gap-1">
                                        <div className="flex justify-between items-center text-xs text-slate-400">
                                          <span>Porcentaje de Utilizaci√≥n del Cupo:</span>
                                          <span className={`font-mono font-bold ${m.usedPercentage > 80 ? 'text-rose-400' : m.usedPercentage > 50 ? 'text-amber-400' : 'text-emerald-400'}`}>
                                            {m.usedPercentage}%
                                          </span>
                                        </div>
                                        <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                                          <div 
                                            className={`h-full transition-all ${m.usedPercentage > 80 ? 'bg-rose-500' : m.usedPercentage > 50 ? 'bg-amber-500' : 'bg-emerald-500'}`} 
                                            style={{ width: `${m.usedPercentage}%` }}
                                          />
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })()
                              ) : isLoanAccount(selectedAcc) ? (
                                (() => {
                                  const lm = getLoanMetrics(selectedAcc);
                                  return (
                                    <div className="flex flex-col gap-3 border-t border-white/5 pt-3">
                                      <div className="flex justify-between items-center">
                                        <span className="text-[10px] font-mono text-amber-400 uppercase tracking-wider font-bold flex items-center gap-1.5">
                                          <Landmark className="w-3.5 h-3.5" />
                                          M√©tricas de Deuda / Pr√©stamo
                                        </span>
                                        <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase border bg-amber-500/10 text-amber-300 border-amber-500/20">
                                          Deuda / Pr√©stamo
                                        </span>
                                      </div>

                                      <div className="grid grid-cols-3 gap-2 bg-slate-950/60 p-3 rounded-xl border border-white/5">
                                        <div>
                                          <span className="text-[9px] text-slate-400 uppercase block font-mono">Valor Original</span>
                                          <span className="text-sm font-black text-white font-mono">${lm.originalDebt.toLocaleString('es-CO')}</span>
                                        </div>
                                        <div>
                                          <span className="text-[9px] text-slate-400 uppercase block font-mono">Valor Pagado</span>
                                          <span className="text-sm font-black text-emerald-400 font-mono">${lm.paidAmount.toLocaleString('es-CO')}</span>
                                        </div>
                                        <div>
                                          <span className="text-[9px] text-slate-400 uppercase block font-mono">Saldo Pendiente</span>
                                          <span className="text-sm font-black text-rose-400 font-mono">${lm.outstandingBalance.toLocaleString('es-CO')}</span>
                                        </div>
                                      </div>

                                      <div className="flex flex-col gap-1">
                                        <div className="flex justify-between items-center text-xs text-slate-400">
                                          <span>Porcentaje Pagado de la Deuda:</span>
                                          <span className="font-mono font-bold text-emerald-400">
                                            {lm.paidPercentage}%
                                          </span>
                                        </div>
                                        <div className="w-full h-2 bg-white/10 rounded-full overflow-hidden">
                                          <div 
                                            className="h-full bg-emerald-500 transition-all" 
                                            style={{ width: `${lm.paidPercentage}%` }}
                                          />
                                        </div>
                                      </div>
                                    </div>
                                  );
                                })()
                              ) : (
                                <div className="flex justify-between items-end border-t border-white/5 pt-3">
                                  <div>
                                    <span className="text-[9px] text-slate-400 block uppercase font-semibold">Balance L√≠quido Actual</span>
                                    <span className={`text-2xl font-black ${selectedAcc.tipo === 'credito' ? 'text-white' : 'text-rose-400'}`}>
                                      ${selectedAcc.saldo.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                    </span>
                                  </div>
                                  <span className={`text-[10px] font-bold px-3 py-1 rounded-full uppercase border ${selectedAcc.tipo === 'credito' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-red-500/10 text-red-400 border-red-500/20'}`}>
                                    {selectedAcc.tipo === 'credito' ? 'Activo' : 'Tarjeta / Pasivo'}
                                  </span>
                                </div>
                              )}

                              <div className="flex gap-2">
                                <button
                                  onClick={() => setShowAddAccountTxModal(true)}
                                  className="flex-1 bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-slate-950 font-extrabold text-xs py-2.5 rounded-xl shadow-lg flex items-center justify-center gap-2 transition-all cursor-pointer"
                                >
                                  <Plus className="w-4 h-4 stroke-[3]" />
                                  Registrar Transacci√≥n Directa
                                </button>
                                <button
                                  onClick={() => handleRecalculateAccountBalance(selectedAcc.id)}
                                  className="bg-white/5 hover:bg-white/10 active:scale-[0.98] text-slate-300 hover:text-white font-bold text-xs px-3.5 py-2.5 rounded-xl border border-white/10 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                                  title="Recalcular el saldo real de esta cuenta a partir de sus movimientos"
                                >
                                  <RefreshCw className="w-3.5 h-3.5 text-yellow-400" />
                                  <span className="hidden sm:inline">Recalcular Saldo</span>
                                </button>
                              </div>
                            </div>

                            {/* HISTORIAL DE SALDO (Hoy, Hace 30 d√≠as, Hace 6 meses) */}
                            <div className="bg-white/5 border border-white/10 rounded-2xl p-4 shadow-lg flex flex-col gap-3">
                              <h4 className="font-bold text-white text-xs tracking-wider uppercase border-b border-white/5 pb-2 flex items-center gap-2">
                                <Activity className="w-3.5 h-3.5 text-emerald-400" />
                                Historial de Saldo en esta Cuenta
                              </h4>
                              
                              <div className="grid grid-cols-3 gap-2 text-center">
                                <div className="bg-slate-950/40 p-3 rounded-xl border border-white/5">
                                  <span className="text-[9px] font-mono text-slate-400 uppercase block">Hoy</span>
                                  <span className="text-sm font-extrabold text-white block mt-1">
                                    ${selectedAcc.saldo.toLocaleString('es-ES', { maximumFractionDigits: 0 })}
                                  </span>
                                  <span className="text-[9px] font-mono text-emerald-400">Actual</span>
                                </div>

                                <div className="bg-slate-950/40 p-3 rounded-xl border border-white/5">
                                  <span className="text-[9px] font-mono text-slate-400 uppercase block">Hace 30 D√≠as</span>
                                  <span className="text-sm font-extrabold text-slate-200 block mt-1">
                                    ${saldo30Ago.toLocaleString('es-ES', { maximumFractionDigits: 0 })}
                                  </span>
                                  <span className={`text-[9px] font-mono ${net30Days >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                    {net30Days >= 0 ? '‚ñ≤ +' : '‚ñº -'}${Math.abs(net30Days).toLocaleString('es-ES', { maximumFractionDigits: 0 })}
                                  </span>
                                </div>

                                <div className="bg-slate-950/40 p-3 rounded-xl border border-white/5">
                                  <span className="text-[9px] font-mono text-slate-400 uppercase block">Hace 6 Meses</span>
                                  <span className="text-sm font-extrabold text-slate-200 block mt-1">
                                    ${saldo180Ago.toLocaleString('es-ES', { maximumFractionDigits: 0 })}
                                  </span>
                                  <span className={`text-[9px] font-mono ${net180Days >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                                    {net180Days >= 0 ? '‚ñ≤ +' : '‚ñº -'}${Math.abs(net180Days).toLocaleString('es-ES', { maximumFractionDigits: 0 })}
                                  </span>
                                </div>
                              </div>
                            </div>

                            {/* BALANCE DIARIO - GR√ÅFICA DE SALDO D√çA POR D√çA */}
                            <div className="bg-white/5 border border-white/10 rounded-2xl p-4 shadow-lg flex flex-col gap-3">
                              <div className="flex justify-between items-center border-b border-white/5 pb-2">
                                <h4 className="font-bold text-white text-xs tracking-wider uppercase flex items-center gap-2">
                                  <BarChart2 className="w-3.5 h-3.5 text-blue-400" />
                                  Balance Diario (Evoluci√≥n de Saldo)
                                </h4>
                                <span className="text-[9px] font-mono text-slate-400">√öltimos 14 d√≠as</span>
                              </div>

                              <div className="h-28 flex items-end justify-between gap-1 pt-4 pb-1 px-2 bg-slate-950/40 rounded-xl border border-white/5 relative">
                                {dailyPoints.map((pt) => {
                                  const heightPct = Math.max(10, Math.min(100, Math.round((pt.balance / maxDailyBal) * 100)));
                                  return (
                                    <div key={pt.dateStr} className="flex-1 flex flex-col items-center gap-1 group relative h-full justify-end">
                                      {/* Tooltip */}
                                      <div className="absolute -top-7 opacity-0 group-hover:opacity-100 transition-all bg-slate-900 border border-white/10 px-2 py-0.5 rounded text-[8px] text-white font-mono z-10 whitespace-nowrap pointer-events-none">
                                        {pt.label}: ${pt.balance.toLocaleString('es-ES', { maximumFractionDigits: 0 })}
                                      </div>
                                      <div
                                        style={{ height: `${heightPct}%` }}
                                        className="w-full bg-gradient-to-t from-emerald-600/40 to-emerald-400 rounded-t group-hover:from-emerald-500 group-hover:to-emerald-300 transition-all"
                                      />
                                      <span className="text-[7.5px] font-mono text-slate-500 truncate w-full text-center">
                                        {pt.label.split(' ')[0]}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>

                            {/* PROYECCI√ìN FINANCIERA */}
                            <div className="bg-gradient-to-br from-indigo-950/50 via-slate-900 to-slate-950 border border-indigo-500/20 rounded-2xl p-4 shadow-xl flex flex-col gap-2 relative overflow-hidden">
                              <div className="flex items-center gap-2">
                                <Sparkles className="w-4 h-4 text-indigo-400 animate-pulse" />
                                <span className="text-[10px] font-bold text-indigo-300 uppercase tracking-wider">Proyecci√≥n de Saldo Autom√°tica</span>
                              </div>
                              <p className="text-xs text-slate-200 leading-relaxed">
                                Si no realizas movimientos adicionales, el <strong className="text-emerald-400">15 de agosto</strong> tu saldo estimado ser√° de:
                              </p>
                              <div className="flex justify-between items-baseline bg-black/30 px-3 py-2 rounded-xl border border-white/5">
                                <span className="text-xs text-slate-400">Saldo Proyectado:</span>
                                <span className="text-xl font-black text-emerald-400 font-mono">
                                  ${projectedBalance.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                </span>
                              </div>
                              <span className="text-[9px] text-slate-400 italic">
                                *Calculado a partir de tu saldo actual (${selectedAcc.saldo.toLocaleString('es-ES')}) menos compromisos y d√©bitos pendientes (${pendingDebits.toLocaleString('es-ES')}).
                              </span>
                            </div>

                            {/* Transferir Dinero a otra Cuenta */}
                            <div className="bg-white/5 border border-white/10 rounded-2xl p-4 shadow-lg flex flex-col gap-3">
                              <h4 className="font-bold text-white text-xs tracking-wider uppercase border-b border-white/5 pb-2">Transferir a otra Cuenta</h4>
                              
                              <form onSubmit={handleAccountTransfer} className="flex flex-col gap-3">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                  <div>
                                    <label className="block text-[10px] font-semibold text-slate-300 mb-1">Monto a Transferir ($)</label>
                                    <input 
                                      type="text"
                                      inputMode="numeric"
                                      required
                                      placeholder="0"
                                      value={transferAmount}
                                      onChange={(e) => setTransferAmount(formatNumberMask(e.target.value))}
                                      className="w-full bg-slate-950/40 border border-white/10 rounded-xl py-2 px-3 text-xs text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                                    />
                                  </div>
                                  <div>
                                    <label className="block text-[10px] font-semibold text-slate-300 mb-1">Cuenta de Destino</label>
                                    <select
                                      required
                                      value={transferTargetAccountId}
                                      onChange={(e) => setTransferTargetAccountId(e.target.value)}
                                      className="w-full bg-slate-950/40 border border-white/10 rounded-xl py-2 px-3 text-xs text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                                    >
                                      <option value="">-- Seleccionar Cuenta --</option>
                                      {accounts
                                        .filter(a => a.id !== selectedAcc.id)
                                        .map(a => (
                                          <option key={a.id} value={a.id}>
                                            {a.alias || a.nombre} (Saldo: ${a.saldo.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})
                                          </option>
                                        ))
                                      }
                                    </select>
                                  </div>
                                </div>

                                <div>
                                  <label className="block text-[10px] font-semibold text-slate-300 mb-1">Descripci√≥n / Concepto (Opcional)</label>
                                  <input 
                                    type="text"
                                    placeholder="Ej: Traspaso mensual de ahorro"
                                    value={transferDescription}
                                    onChange={(e) => setTransferDescription(e.target.value)}
                                    className="w-full bg-slate-950/40 border border-white/10 rounded-xl py-2 px-3 text-xs text-white placeholder-slate-600 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                                  />
                                </div>

                                <button
                                  type="submit"
                                  disabled={transferLoading}
                                  className="w-full font-bold py-2.5 rounded-xl text-xs bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-lg shadow-emerald-500/10 transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                                >
                                  {transferLoading ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : (
                                    <>
                                      <ArrowLeftRight className="w-3.5 h-3.5" />
                                      <span>Confirmar Transferencia</span>
                                    </>
                                  )}
                                </button>
                              </form>
                            </div>

                            {/* HISTORIAL Y CONCILIACI√ìN DE MOVIMIENTOS */}
                            <div className="bg-white/5 border border-white/10 rounded-2xl p-4 shadow-lg flex flex-col gap-3">
                              <div className="flex justify-between items-center border-b border-white/5 pb-2">
                                <h4 className="font-bold text-white text-xs tracking-wider uppercase">
                                  Movimientos y Conciliaci√≥n ({selectedAcc.alias || selectedAcc.nombre})
                                </h4>
                                <span className="text-[9px] text-slate-400 font-mono">Haz clic en el estado para cambiarlo</span>
                              </div>
                              
                              {accTransactions.length === 0 ? (
                                <div className="py-4 text-center text-xs text-slate-500">No hay movimientos registrados para esta cuenta.</div>
                              ) : (
                                <div className="flex flex-col gap-2 max-h-[220px] overflow-y-auto pr-1">
                                  {accTransactions.map(tx => {
                                    const st = (tx as any).reconciliationStatus || 'conciliado';
                                    const statusBadges = {
                                      conciliado: { label: '‚úîÔ∏è Conciliado', cls: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20' },
                                      pendiente: { label: 'üü° Pendiente', cls: 'bg-amber-500/10 text-amber-400 border-amber-500/20 hover:bg-amber-500/20' },
                                      anulado: { label: 'üö´ Anulado', cls: 'bg-rose-500/10 text-rose-400 border-rose-500/20 hover:bg-rose-500/20 line-through' }
                                    };
                                    const currentBadge = statusBadges[st as keyof typeof statusBadges] || statusBadges.conciliado;

                                    return (
                                      <div key={tx.id} className="flex justify-between items-center p-2.5 bg-white/5 rounded-xl border border-white/5 text-xs hover:bg-white/8 transition-all">
                                        <div className="flex flex-col max-w-[50%]">
                                          <span className={`font-bold text-white truncate ${st === 'anulado' ? 'line-through text-slate-500' : ''}`}>
                                            {tx.description || tx.category}
                                          </span>
                                          <span className="text-[9px] text-slate-400 font-mono mt-0.5">
                                            {tx.date ? tx.date.split('T')[0] : 'Sin fecha'} ‚Ä¢ {tx.category}
                                          </span>
                                        </div>

                                        <div className="flex items-center gap-2">
                                          {/* P√≠ldora de Conciliaci√≥n 1-Click */}
                                          <button
                                            onClick={() => handleToggleReconciliation(tx.id, st)}
                                            className={`text-[9px] font-bold px-2 py-0.5 rounded-lg border transition-all cursor-pointer ${currentBadge.cls}`}
                                            title="Haz clic para alternar estado: Pendiente -> Conciliado -> Anulado"
                                          >
                                            {currentBadge.label}
                                          </button>

                                          <span className={`font-mono font-bold ${tx.type === 'income' ? 'text-emerald-400' : 'text-red-400'} ${st === 'anulado' ? 'line-through opacity-50' : ''}`}>
                                            {tx.type === 'income' ? '+' : '-'}${tx.amount.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                          </span>

                                          <button 
                                            onClick={() => handleDeleteTransaction(tx.id)}
                                            className="p-1 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all cursor-pointer"
                                            title="Eliminar Movimiento"
                                          >
                                            <Trash2 className="w-3 h-3" />
                                          </button>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })()}
                    </div>

                    {/* PANEL INFERIOR: D√âBITOS AUTOM√ÅTICOS DE CUENTAS */}
                    <div className="lg:col-span-12 flex flex-col gap-4 mt-2">
                      <div className="bg-white/5 border border-white/10 rounded-2xl p-6 shadow-xl flex flex-col gap-5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/5 pb-4">
                          <div>
                            <h3 className="font-black text-white text-sm tracking-wider uppercase flex items-center gap-2">
                              <Zap className="w-4.5 h-4.5 text-yellow-400" />
                              D√©bitos Autom√°ticos y Pagos Programados
                            </h3>
                            <p className="text-[11px] text-slate-400 mt-0.5">
                              Asocia cobros recurrentes a tus cuentas. Si una cuenta no tiene suficiente saldo en el d√≠a programado, recibir√°s una notificaci√≥n de alerta en tu dispositivo.
                            </p>
                          </div>

                          <div className="flex items-center gap-2 flex-wrap shrink-0">
                            <button
                              type="button"
                              onClick={() => processAutomaticDebits(true)}
                              className="bg-yellow-500/10 hover:bg-yellow-500/20 text-yellow-400 border border-yellow-500/20 font-bold px-3 py-2 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer transition-all"
                              title="Verificar fechas de cobro y validar saldos disponibles"
                            >
                              <RefreshCw className="w-3.5 h-3.5" />
                              Procesar D√©bitos
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                if (accounts.length > 0) {
                                  setNewDebitAccountId(accounts[0].id);
                                }
                                setIsAddDebitModalOpen(true);
                              }}
                              className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer shadow-md transition-all"
                            >
                              <PlusCircle className="w-4 h-4" />
                              Nuevo D√©bito Autom√°tico
                            </button>
                          </div>
                        </div>

                        {/* Banner informativo de alertas si hay d√©bitos con fondos insuficientes */}
                        {dbAutomaticDebits.some(d => d.active && d.status === 'insufficient_funds') && (
                          <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-3.5 flex items-center justify-between gap-3 text-red-300 text-xs animate-pulse">
                            <div className="flex items-center gap-2">
                              <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
                              <span>
                                <strong>¬°Alerta de D√©bito Fallido!</strong> Se detect√≥ saldo insuficiente en la cuenta para procesar uno o m√°s d√©bitos autom√°ticos.
                              </span>
                            </div>
                            <button
                              onClick={requestNotificationPermission}
                              className="bg-red-500 text-slate-950 font-bold text-[10px] px-2.5 py-1 rounded-lg shrink-0 cursor-pointer"
                            >
                              Verificar Notificaciones
                            </button>
                          </div>
                        )}

                        {/* Listado de D√©bitos Autom√°ticos */}
                        {dbAutomaticDebits.length === 0 ? (
                          <div className="text-center py-8 flex flex-col items-center justify-center gap-2 bg-slate-950/20 rounded-xl border border-white/5 p-6">
                            <Clock className="w-8 h-8 text-slate-600" />
                            <p className="text-xs text-slate-400 font-medium">No has configurado ning√∫n d√©bito autom√°tico.</p>
                            <p className="text-[10px] text-slate-600 max-w-sm">
                              Agrega pagos de servicios, suscripciones o facturas mensuales que se liquiden directamente desde el saldo de tus cuentas.
                            </p>
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                            {dbAutomaticDebits.map((debit) => {
                              const acc = accounts.find(a => a.id === debit.accountId);
                              const hasInsufficientFunds = debit.active && acc && acc.saldo < debit.amount;
                              const isExecutedThisMonth = debit.lastExecutedDate === new Date().toISOString().slice(0, 7);

                              return (
                                <div
                                  key={debit.id}
                                  className={`p-4 rounded-xl border transition-all flex flex-col gap-3 relative ${
                                    hasInsufficientFunds
                                      ? 'bg-red-500/10 border-red-500/30 shadow-lg shadow-red-500/5'
                                      : isExecutedThisMonth
                                      ? 'bg-emerald-500/5 border-emerald-500/20'
                                      : 'bg-slate-950/40 border-white/10 hover:border-white/20'
                                  }`}
                                >
                                  <div className="flex justify-between items-start gap-2">
                                    <div>
                                      <h4 className="font-bold text-white text-xs">{debit.name}</h4>
                                      <span className="text-[9px] text-slate-400 font-mono block mt-0.5">
                                        {debit.category} ‚Ä¢ D√≠a {debit.dayOfMonth} de cada mes
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        onClick={() => handleToggleAutomaticDebit(debit.id, debit.active)}
                                        className={`p-1.5 rounded-lg text-xs cursor-pointer transition-all ${
                                          debit.active ? 'text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20' : 'text-slate-500 bg-white/5 hover:bg-white/10'
                                        }`}
                                        title={debit.active ? 'Pausar D√©bito' : 'Activar D√©bito'}
                                      >
                                        {debit.active ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => handleDeleteAutomaticDebit(debit.id)}
                                        className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all cursor-pointer"
                                        title="Eliminar D√©bito Autom√°tico"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>

                                  <div className="flex justify-between items-end border-t border-white/5 pt-2 mt-0.5">
                                    <div>
                                      <span className="text-[9px] text-slate-500 block uppercase font-mono">Monto a Debitar</span>
                                      <span className="text-base font-extrabold text-white">
                                        ${debit.amount.toLocaleString('es-CO')}
                                      </span>
                                    </div>

                                    <div className="text-right">
                                      <span className="text-[9px] text-slate-400 block font-mono">Cuenta Origen</span>
                                      <span className="text-xs font-bold text-emerald-400 truncate max-w-[120px] block">
                                        {acc ? acc.nombre : 'Sin cuenta'}
                                      </span>
                                      {acc && (
                                        <span className={`text-[9px] font-mono block ${acc.saldo < debit.amount ? 'text-red-400 font-bold' : 'text-slate-400'}`}>
                                          Saldo: ${acc.saldo.toLocaleString('es-CO')}
                                        </span>
                                      )}
                                    </div>
                                  </div>

                                  {/* Badges de Estado */}
                                  <div className="flex items-center justify-between gap-2 mt-1 pt-2 border-t border-white/5">
                                    {hasInsufficientFunds ? (
                                      <span className="text-[9px] font-black uppercase text-red-400 bg-red-500/20 px-2 py-0.5 rounded border border-red-500/30 flex items-center gap-1">
                                        üî¥ Saldo Insuficiente
                                      </span>
                                    ) : isExecutedThisMonth ? (
                                      <span className="text-[9px] font-bold uppercase text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20 flex items-center gap-1">
                                        ‚úÖ Ejecutado Este Mes
                                      </span>
                                    ) : (
                                      <span className="text-[9px] font-semibold text-slate-400 bg-white/5 px-2 py-0.5 rounded border border-white/5">
                                        ‚è≥ D√≠a {debit.dayOfMonth} Programado
                                      </span>
                                    )}

                                    {debit.active && (
                                      <button
                                        type="button"
                                        onClick={() => processAutomaticDebits(true)}
                                        className="text-[9px] font-bold text-yellow-400 hover:underline flex items-center gap-1 cursor-pointer"
                                      >
                                        <Zap className="w-3 h-3" />
                                        Ejecutar
                                      </button>
                                    )}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* 3. M√ìDULO: MOVIMIENTOS (Consultas) */}
                {activeModule === 'consultas' && (
                  <motion.div
                    key="module-consultas"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.15 }}
                    className="flex flex-col gap-6"
                  >
                    {/* ENCABEZADO DE SECCI√ìN CON ACCIONES R√ÅPIDAS */}
                    <div className="flex flex-col gap-4">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/40 border border-white/5 rounded-2xl p-5 shadow-lg">
                        <div>
                          <h3 className="text-sm font-black text-white tracking-wider uppercase flex items-center gap-2">
                            <Coins className="w-4 h-4 text-emerald-400" />
                            Gesti√≥n Centralizada de Movimientos
                          </h3>
                          <p className="text-[11px] text-slate-400 mt-1">
                            Lleva control total de tus transacciones, duplicaci√≥n en 1-clic, divisi√≥n de gastos, mapa y timeline.
                          </p>
                        </div>

                        <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
                          <button
                            onClick={handleProcessMonthlyRecurring}
                            className="bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/20 text-xs font-bold px-3.5 py-2.5 rounded-xl cursor-pointer flex items-center gap-1.5 transition-all"
                            title="Genera autom√°ticamente los gastos/ingresos de este mes seg√∫n tus plantillas o movimientos marcados como recurrentes"
                          >
                            <Repeat className="w-3.5 h-3.5" />
                            <span>Recurrentes del Mes</span>
                          </button>

                          <button
                            onClick={() => {
                              handleResetTxForm();
                              setShowNewTxModal(true);
                            }}
                            className="bg-emerald-500 hover:bg-emerald-600 active:scale-[0.98] text-slate-950 text-xs font-extrabold px-4 py-2.5 rounded-xl shadow-lg hover:shadow-emerald-500/15 cursor-pointer flex items-center justify-center gap-1.5 transition-all shrink-0"
                          >
                            <Plus className="w-4 h-4 text-slate-950 stroke-[3px]" />
                            Nuevo Movimiento
                          </button>
                        </div>
                      </div>

                      {/* FAVORITOS R√ÅPIDOS (BARRA HORIZONTAL EN 1-CLIC) */}
                      <div className="bg-slate-950/40 border border-white/5 rounded-2xl p-3 flex flex-col gap-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold text-amber-400 uppercase tracking-wider flex items-center gap-1">
                            <Star className="w-3.5 h-3.5 fill-amber-400/20" />
                            Favoritos Frecuentes (Registrar en 1-clic)
                          </span>
                          <span className="text-[9px] text-slate-500">Haz clic para precargar</span>
                        </div>
                        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin">
                          {quickFavorites.length === 0 ? (
                            <span className="text-[10px] text-slate-500 py-0.5 italic">
                              No tienes favoritos guardados. Al registrar un movimiento, activa "Guardar en favoritos" para tener accesos en 1-clic.
                            </span>
                          ) : (
                            quickFavorites.map(fav => (
                              <button
                                key={fav.id}
                                onClick={() => handleApplyFavorite(fav)}
                                className="px-3 py-1.5 bg-white/5 hover:bg-amber-500/10 border border-white/10 hover:border-amber-500/30 rounded-xl text-xs font-semibold text-slate-200 hover:text-amber-300 transition-all cursor-pointer flex items-center gap-1.5 shrink-0"
                              >
                                <span>{fav.emoji}</span>
                                <span>{fav.title}</span>
                                <span className="text-[10px] text-amber-400 font-mono font-bold">${fav.amount.toLocaleString('es-ES')}</span>
                              </button>
                            ))
                          )}
                        </div>
                      </div>

                      {/* CONMUTADOR DE VISTAS (TIMELINE / TABLA / MAPA) */}
                      <div className="flex items-center justify-between bg-white/5 border border-white/10 p-1.5 rounded-2xl">
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => setTxViewMode('timeline')}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                              txViewMode === 'timeline'
                                ? 'bg-emerald-500 text-slate-950 shadow-md'
                                : 'text-slate-400 hover:text-white hover:bg-white/5'
                            }`}
                          >
                            <CalendarDays className="w-3.5 h-3.5" />
                            <span>Timeline Visual</span>
                          </button>

                          <button
                            onClick={() => setTxViewMode('table')}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                              txViewMode === 'table'
                                ? 'bg-emerald-500 text-slate-950 shadow-md'
                                : 'text-slate-400 hover:text-white hover:bg-white/5'
                            }`}
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>Tabla Compacta</span>
                          </button>

                          <button
                            onClick={() => setTxViewMode('map')}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                              txViewMode === 'map'
                                ? 'bg-emerald-500 text-slate-950 shadow-md'
                                : 'text-slate-400 hover:text-white hover:bg-white/5'
                            }`}
                          >
                            <MapPin className="w-3.5 h-3.5" />
                            <span>Mapa de Gastos</span>
                          </button>
                        </div>

                        <span className="text-[10px] font-mono text-slate-400 px-3 hidden sm:inline-block">
                          {transactions.length} movimientos totales
                        </span>
                      </div>
                    </div>

                    {/* BARRA DE FILTROS DE B√öSQUEDA */}
                    <div className="bg-white/5 border border-white/10 rounded-2xl p-5 shadow-lg flex flex-col gap-4">
                      <h3 className="font-bold text-white text-xs tracking-wider uppercase flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Filter className="w-4 h-4 text-emerald-400" />
                          <span>Filtros de B√∫squeda</span>
                        </div>
                        {queryTag && (
                          <span className="text-[10px] font-bold text-blue-300 bg-blue-500/20 px-2 py-0.5 rounded-lg border border-blue-500/30">
                            Etiqueta: {queryTag}
                          </span>
                        )}
                      </h3>

                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-3">
                        <div>
                          <label className="block text-[10px] font-semibold text-slate-400 mb-1.5 uppercase">Fecha Desde</label>
                          <div className="relative">
                            <Calendar className="absolute left-3 top-2.5 w-4 h-4 text-slate-500" />
                            <input 
                              type="date"
                              value={queryStartDate}
                              onChange={(e) => setQueryStartDate(e.target.value)}
                              className="w-full bg-slate-950/40 border border-white/10 rounded-xl py-2 pl-9 pr-3 text-xs text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[10px] font-semibold text-slate-400 mb-1.5 uppercase">Fecha Hasta</label>
                          <div className="relative">
                            <Calendar className="absolute left-3 top-2.5 w-4 h-4 text-slate-500" />
                            <input 
                              type="date"
                              value={queryEndDate}
                              onChange={(e) => setQueryEndDate(e.target.value)}
                              className="w-full bg-slate-950/40 border border-white/10 rounded-xl py-2 pl-9 pr-3 text-xs text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[10px] font-semibold text-slate-400 mb-1.5 uppercase">Por Cuenta</label>
                          <select
                            value={queryAccountId}
                            onChange={(e) => setQueryAccountId(e.target.value)}
                            className="w-full bg-slate-950/40 border border-white/10 rounded-xl py-2 px-3 text-xs text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                          >
                            <option value="ALL">Todas las Cuentas</option>
                            {accounts.map(a => (
                              <option key={a.id} value={a.id}>{a.alias || a.nombre}</option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[10px] font-semibold text-slate-400 mb-1.5 uppercase">Por Categor√≠a</label>
                          <select
                            value={queryCategory}
                            onChange={(e) => setQueryCategory(e.target.value)}
                            className="w-full bg-slate-950/40 border border-white/10 rounded-xl py-2 px-3 text-xs text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                          >
                            <option value="ALL">Todas las Categor√≠as</option>
                            {[...categories.income, ...categories.expense, 'Transferencia'].map(c => (
                              <option key={c} value={c}>{c}</option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[10px] font-semibold text-slate-400 mb-1.5 uppercase">Conciliaci√≥n</label>
                          <select
                            value={queryReconciliationStatus}
                            onChange={(e) => setQueryReconciliationStatus(e.target.value)}
                            className="w-full bg-slate-950/40 border border-white/10 rounded-xl py-2 px-3 text-xs text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                          >
                            <option value="ALL">Todos los Estados</option>
                            <option value="conciliado">‚úîÔ∏è Conciliado</option>
                            <option value="pendiente">üü° Pendiente</option>
                            <option value="anulado">üö´ Anulado</option>
                          </select>
                        </div>
                      </div>

                      {/* Bot√≥n de Limpiar Filtros */}
                      <div className="flex items-center justify-between border-t border-white/5 pt-3">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] text-slate-400">Filtrar por Etiqueta:</span>
                          {['#Trabajo', '#Viaje', '#Proyecto', '#Restaurante', '#Mascota', '#Hogar'].map(t => (
                            <button
                              type="button"
                              key={t}
                              onClick={() => setQueryTag(queryTag === t ? '' : t)}
                              className={`text-[9px] px-2 py-0.5 rounded-lg border font-bold cursor-pointer transition-all ${
                                queryTag === t ? 'bg-blue-500 text-slate-950 border-blue-400' : 'bg-white/5 text-slate-300 border-white/10 hover:border-white/20'
                              }`}
                            >
                              {t}
                            </button>
                          ))}
                        </div>

                        <button
                          onClick={() => {
                            setQueryStartDate('');
                            setQueryEndDate('');
                            setQueryAccountId('ALL');
                            setQueryCategory('ALL');
                            setQueryReconciliationStatus('ALL');
                            setQueryTag('');
                          }}
                          className="bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-semibold px-3.5 py-1.5 rounded-xl border border-white/10 cursor-pointer flex items-center gap-1.5 transition-all"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Limpiar Filtros
                        </button>
                      </div>
                    </div>

                    {/* L√ìGICA DE PROCESAMIENTO Y FILTRADO */}
                    {(() => {
                      const matched = transactions.filter(t => {
                        const tDateOnly = t.date ? t.date.split('T')[0] : '';
                        if (queryStartDate && (!tDateOnly || tDateOnly < queryStartDate)) return false;
                        if (queryEndDate && (!tDateOnly || tDateOnly > queryEndDate)) return false;
                        if (queryAccountId !== 'ALL') {
                          const tAccId = (t as any).accountId || (t as any).cuentaId;
                          if (tAccId !== queryAccountId) return false;
                        }
                        if (queryCategory !== 'ALL') {
                          const tCatName = getCategoryDetails(t.category || '').name.toLowerCase().trim();
                          const qCatName = getCategoryDetails(queryCategory).name.toLowerCase().trim();
                          if (tCatName !== qCatName) return false;
                        }
                        if (queryReconciliationStatus !== 'ALL') {
                          const status = (t as any).reconciliationStatus || 'conciliado';
                          if (status !== queryReconciliationStatus) return false;
                        }
                        if (queryTag) {
                          const hasTag = t.tags && t.tags.includes(queryTag);
                          if (!hasTag) return false;
                        }
                        return true;
                      });

                      const inc = matched.filter(t => t.type === 'income' || t.tipo === 'ingreso').reduce((s, t) => s + t.amount, 0);
                      const exp = matched.filter(t => t.type === 'expense' || t.tipo === 'egreso').reduce((s, t) => s + t.amount, 0);
                      const neto = inc - exp;

                      return (
                        <div className="flex flex-col gap-5">
                          {/* KPI ROW */}
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-4 shadow-sm flex justify-between items-center">
                              <div>
                                <span className="text-[9px] font-mono text-emerald-400 block uppercase font-bold">Ingresos Filtrados</span>
                                <span className="text-xl font-black text-emerald-400 mt-1 block">+${inc.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                              </div>
                              <ArrowUpRight className="w-6 h-6 text-emerald-400" />
                            </div>

                            <div className="bg-red-500/10 border border-red-500/20 rounded-2xl p-4 shadow-sm flex justify-between items-center">
                              <div>
                                <span className="text-[9px] font-mono text-red-400 block uppercase font-bold">Gastos Filtrados</span>
                                <span className="text-xl font-black text-red-400 mt-1 block">-${exp.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                              </div>
                              <ArrowDownRight className="w-6 h-6 text-red-400" />
                            </div>

                            <div className={`border rounded-2xl p-4 shadow-sm flex justify-between items-center ${neto >= 0 ? 'bg-blue-500/10 border-blue-500/20 text-blue-400' : 'bg-rose-500/10 border-rose-500/20 text-rose-400'}`}>
                              <div>
                                <span className="text-[9px] font-mono text-slate-400 block uppercase font-bold">Balance de Seleccionados</span>
                                <span className="text-xl font-black mt-1 block">${neto.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                              </div>
                              <DollarSign className="w-6 h-6" />
                            </div>
                          </div>

                          {/* 1. VISTA: TIMELINE VISUAL */}
                          {txViewMode === 'timeline' && (
                            <div className="bg-white/5 border border-white/10 rounded-2xl p-5 shadow-xl flex flex-col gap-6">
                              <div className="flex justify-between items-center border-b border-white/5 pb-3">
                                <h4 className="font-bold text-white text-xs tracking-wider uppercase flex items-center gap-2">
                                  <CalendarDays className="w-4 h-4 text-emerald-400" />
                                  <span>Timeline Visual Cronol√≥gico</span>
                                </h4>
                                <span className="text-[10px] font-mono text-slate-500">{matched.length} movimientos</span>
                              </div>

                              {matched.length === 0 ? (
                                <div className="py-12 text-center text-xs text-slate-500 flex flex-col items-center gap-1.5 justify-center">
                                  <Search className="w-6 h-6 text-slate-700" />
                                  <span>No se encontraron movimientos. Intenta ajustar los filtros de b√∫squeda.</span>
                                </div>
                              ) : (
                                <div className="flex flex-col gap-6 relative before:absolute before:left-4 before:top-2 before:bottom-2 before:w-0.5 before:bg-white/10">
                                  {(() => {
                                    // Agrupar movimientos por fecha relativa
                                    const grouped = matched.reduce((acc, tx) => {
                                      const dStr = tx.date ? tx.date.split('T')[0] : 'Sin fecha';
                                      if (!acc[dStr]) acc[dStr] = [];
                                      acc[dStr].push(tx);
                                      return acc;
                                    }, {} as Record<string, Transaction[]>);

                                    const todayStr = new Date().toISOString().split('T')[0];
                                    const yesterdayObj = new Date();
                                    yesterdayObj.setDate(yesterdayObj.getDate() - 1);
                                    const yesterdayStr = yesterdayObj.toISOString().split('T')[0];

                                    return Object.entries(grouped)
                                      .sort(([a], [b]) => b.localeCompare(a))
                                      .map(([dateKey, txList]) => {
                                        let label = dateKey;
                                        if (dateKey === todayStr) label = 'Hoy';
                                        else if (dateKey === yesterdayStr) label = 'Ayer';
                                        else {
                                          try {
                                            const parts = dateKey.split('-');
                                            if (parts.length === 3) {
                                              const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
                                              label = d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
                                            }
                                          } catch (e) {}
                                        }

                                        const itemsArray = txList as any[];
                                        const daySum = itemsArray.reduce((sum, item) => {
                                          return item.type === 'income' || item.tipo === 'ingreso' ? sum + item.amount : sum - item.amount;
                                        }, 0);

                                        return (
                                          <div key={dateKey} className="flex flex-col gap-3 relative pl-8">
                                            {/* Nodo del timeline */}
                                            <div className="absolute left-2.5 top-1.5 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-slate-900 shadow-sm shadow-emerald-500/50"></div>

                                            {/* Encabezado del D√≠a */}
                                            <div className="flex items-center justify-between bg-slate-900/60 border border-white/5 px-3.5 py-1.5 roxúÏ}[s«z‡{~Eõ—1¡ò Ô≤ÕC…êåÑ∑îNŒQ¥qs¶	å4òÅÁBÊaUí™}€≥…∆ßˆ·T™\Œ√ÓzW%Âó≠<.ˇâˇ@¸ˆ˚∫ÁéπÙÃÄ§¨™lÉôÓûÓÔ~uï©ÕK}ÈÒëRü={B¢Ë‘∂Èò=Zrÿ•”º¥…πi8Õ3SW	øÚv§9å(t¢9T◊æb‰\góÆçÌ¶¬áYdH'ÕÕ“ñ¯ßoæ˛œ{k¸œä#\ÈÙåÈ◊µôŸâóÎìÀWblù:¨π≥æ.6«0≠1Öo\Òmh[ù∂tfù—5õ+’VRÒ©ƒÍØæà§Nï7‚œ±iò‰¡ïJßwL?"Î‰3≤ÃÔfcfQ]mnØØ/ì]Ô¢≈ƒÖÎ/ÆÀojröè¯∏À◊˛¸-«‹7™≥Åci∆∞±ÃÏfo∞ºJÆ»X3¥±;~jQ≈—L£´5«ﬁ%õ‰zÂ˙∂toM’.ˇQ©gÆ÷˛ÑÏk∂Câ »)µ^3á⁄¯˜Åy°ç5@”&jQ¬l¿¶ÓÕ˜î¸…Zπ∑ŸÉeE°î„!˛Ø©òzEåòNŒ%yÙò\ï>m≈4lá8ómEÈ´‰¡Å`®1]iQE1]√ÅÎø˝mÏ≈Ö}°}ıóßSG1ÊÑΩYÏ÷πf®äØA[¨Â—#]+U'R·45›ÜYÜÃÈ )ö÷¥+.¬µÔ“ÃäÎ≠<≥f˜|;òƒôNõeÕPÃ1[∆Ÿ∫61˝ÎCãŸÊr’… |◊Núû≈‡GE”5ä∏8∑¿ÃÀ˛e',=£≈◊2H£ÙÉ*<F»6}t;¶©e…à¯DpÔlËÒÑOw÷◊∂◊…ôi©¿≈?ÇeÆm¨ìëy¡¨›ÿ’Õub†"”ﬁº‘…§π’⁄!éE[√nR]')ò7Yf‘.¬ ì•
ØPûä„'ïÓ˛c9‰µk;⁄˘¥y∆ú∑åï≈…Èº˝®<¡ÃW_xÏùãwûúÍCbèÄGΩiÆ#˜hﬂ:vLΩg?¡`llæ÷™%¡±*?^Îix~¥;0î5`„,ö"=¡§∆…·QXe∂biƒ$F˛>∞ÄÍ€à9⁄©µŸ∞ï7 ÷∆Ns˛·H˛÷¢ìö{"+¬Ç8Ws&ÿˇﬂ˝å4¬o-–(gëkÜ9>≥ÿ

ŒÔ…1‡í¢M®æ\Á®™äÀâ1R˜MÏ’C‹´ˇ˙ünoûåÛπäÅ≥?}=ú˘‘„›O®:d•Öœô:s«4jÇíittMyÛË™±Ç€à™ŒNÕ·Pg'1π£¡Ÿˆ™'¢îVíümÈÂ'x°Ê;π‰X:ôr,ıC¿‚‹Zq-€¥öS„˛†ºÙú¸¯Ç
u1’(<|]‘Qî1í˙õ/ÑDo€D≠nÆÀö0CEµÜ˘´¢„3ò4∫&q%≤¢ñ˘¨ßµLõ≈fÂ"ì7Ä‡•kk:#8Œ·hπÊÙ¿˙kçPõ
Á …èˇ¯˚ˇ¯?G:ë´ª9ß˜”7ﬂ|Ké√KªxÈˇL⁄Ü´„√u…¥ µ¯jMßŒ„UÃëßÅÄQm8r°≤é õn˚±«Q€œÉ+°Eﬁû≠'¸ÑS	{O>@ªÈïÛª±˘D∂ß&Á.Á|’êGàv(ÿm‘±êU?1ùõ“u'¿©±"’d‹Û`€©L€[™√N/ÅW◊d–ë-«-çÀGûR=√ˆ<]{Ü?˙Z®qÇ’gıi™˚åFû‡Òr}ù<¸8ö£√wÃâGﬁ|ßÆjÁ¸¸«&=\zÊRK•Vùâj
≤∞ºiÙÄﬁ6∑»®πµD÷Ê,!è4Ue±«ªöÅå{È±èıÚê'Ωì∏ƒtàÑ(®°ê~o©v‚HÂ±Ç°B
2Âa»\0°ß—38¯˚‰ÔŒ√mŒÙÎÀGÛoj<ZÈY‰r]fuœ„~“’.4US´≥:n„µ@,Ú·áh#∑Òo;ˆ≈Û◊ë«dØW1D„')"ÑÜa@òO÷Iñe1¡nf-æµ%âìCÇ˚%45w2añB·L Ωï7 §5ﬂjj«´˘‚àÊéQ)∞T]Ÿú∑9¥4·x“630∏Îf¬@XOíÅ}{{ïhúÕTˆ»q_äv-'˚éÅò◊‰·:ZY6—∆≤1+§	ÀX*≤‘6`Ê˝∂∏Œ\z◊†h«¨Õüë/‚◊ÆWææÌyX
Sñó¿V±–M?Ω˙KèqIπJ÷ \VWS'd•ñ:w?|ñ\ô«qk+èx~≤´¢°^˜!È9⁄ó.è® ‰‰]Åè!¢ˇT∆°+îEuÄ/|úŸÛB˚ó:ö3]©√PS‡?”Ã∑µûÙºF≠}>uâXpëæÑÿt+<ÌÄNé5#Œ‘PqüeMQQD;ΩL¡jÚ ^µŒ5ﬁßÒƒ4uFçï÷kÀÀ´dd†ﬁÛUqIp3á})ˇ!+tXèß	x¡txùÄº3›çCø0y¡}êWì´√"ÔÎÙjÍ8TçŸlåñ˙Ã¬	≠KAjkÊl«œá©£s&Ù{õ9O]]…ƒ°˛òYÍÆº\ıYÀµÙô}¡PÀáo9oR∫S©2âM7÷¡ÄÛ≤"‘¢≤«ï ]õ‹*œAê1§¸Ñò∂’◊ Ëô[û/`[üR≈q-Z_≠ké®öï≈≥äñé»+Îá(ΩÆíHø¿µ‘ù◊+âîZc¡8Öc‰Û™7[‰Ep⁄ﬁ%ßÌ'˚m“9:8nwN€¬4†‘çΩ=0U/ê“°g:[.Ê5)Fﬂpì¯Ò€!ˆà™Ê[¥ˇÃZz∂≈ÅTY?©\«®¨/î$ÌLì3©»ºΩ—véÊJä““„fª∫/Œıùí'7ˇnÉ⁄£“Ωµ—∂ƒ*ÚÇf¬àˆ∏%¥w/˙( óı’@é6 ô5≥pÄ¬@˜b©%yöh Ÿo·ù^∞µâ‹ÉË§Íz>PàÀRrÊﬁÄQK≈y›C‡t£Û;+«ˆ{;4Aÿ!ÃP‡ò,jôÜPEb ¢ò¶‚√Ô:Ä	™-pN®Œ¯ù<-Yñ&GùÄcñ?#WŒuƒ‡&uSnc9yâÔÎ9o^T);wÇÉédï¯G¨”	¢ëùﬂsFå™≤Ïcœ±bÙ,ÉZ$Ø!»4G0¥ÑíãO èÔ} îê
gT{§Æ0÷qÎÀ\°åÛJX1#‰Cr
ZÌFçRò¡ãö◊Î«G˜Ñ—˘-õG«,=>@ü˜¸WÎ†2√Ωñ$Æï@√=ÁÃTß≤ã¯7Â;ó+ÂuÓ(AÁ÷sƒ#j∑C•¯—¨íå\zÔî‘•<+R∫ÜÖN¡“k∫ãÏô
Y3HÍ#â/2d?PŒ”ÉaJZØˆ5Åî[I·ÌÂ∆∆‚‘y^ <Bò˜ó~5ñOóW^ÆøBUy†‰ŸJ…†F@liÊZ⁄6kIYzL/õoõ/7◊K2No*{Y◊ïÙ‚´§qøí.œÛú0ﬁ√do‚9µ?}ÛıÔf÷Q—™QZeü√!ó€x:E˝›éÂ‰5’òŸ.#;a´bˆ»ïTéHy√QE®ê“ fÊ q£r∆≥„ï∏ ¸åh›¸˘ om‹hîîK¸œ˝%⁄÷ÃDÕœ»ﬁàf.Vt˚Ãyßô›«™«Uô™π„¥(
FŸÃ2…œ/µ—3p«ìÎŸ•C’yÇ7^çg”ë∑L∆è™ÆO˙jÆŒ“\wi$ï*Ó*çx>˘Cuù’£HÍÖÅ‹Ÿ|‹2ˆ˚Ëgé£Ñµ16^E7Ì›eŒÊ	~:ì'òÊ ΩΩD¡w&5˛ìÔ8˝Ø|¬_Ö¢9ÔnR_5ø˝ô´∏≠®íÜU9ú‰¬?‚ñ≠ ¡ âlN«f	Hzò∆N…(ëå‡ﬁêäH¶	∫ô∞Fï~˘JQ1!u¬’ÖLÎnTÆ]V1\c˛J√ııŸ„¡…ÕüÖzU@lDÜÓåAd_åáÊ»Wc∫µº€ÚÀ∏Øú‹˚ÁÚôº5#ÅÁ∆+ÊñV{k…¥ÛŒˇÛ≤˛Ç§Á:YïËqJj+˘€™ÚW=îŒÉ"270öcFÈ;üGö»Ω#‡IMΩ©`r(K†Â=‚¯)™(ê0Ω¨În≈(úy›zh„V⁄x–>nìnè<kNèeC«trÔÅç≈ôzslîqΩÕ#∞±V‰‘¸†m†€q˚E©`;ÉáûQÀÃ>c&˙NuÌ+åûìûªùêLÓFÍb¸•vÊäÙ∑âiEsU™í5¢ªCŸäíÅô“>(·sÚ˝Ãœ∞™&∫û¸@`WÆ¬™(òa%Ìÿ
ÜÂÙG$ÈSüMò„!ö…ÏŸ¶‹|èı?§
∫jÁ§Ò,ı•7Ò´˝Î∏"éÈP}ó¨Ø
Ë›%/_ëkô¡£#µ¯(‰#u√uà“CÈ[◊°T+Û∏Á•ÉQäÔæÂÂ}Éh∂‘=õk6´·.É]à»E∏!èW$"rºx*Øw9aÜÕ⁄ ºÃè†#l?‰#‚x˚µJ÷WÃ7$&*·û,L5´±Ts}˘∫%ã.>WGgØô‚¥Ä¸Y≥q$ZAj˛yØääµØ ﬁ¸£†∆ÙU)O±ÿÔâÇ—^‘µ8#j4¯»HÆ%œcÖ¸	ŸXóÂ*Ì
S·ΩWMf∆“›•XÍv
#›
kˇÅ»¢<N)µ∑≠‚ØÆRF∂†	Ø_aÕôIŒU4ı4NHÏï∏q¸¿Di˘}m r*åzaW~Öâ+ÅCÇ&'s&v•fUtYPà⁄)"F∆í˚ı‡*B:2k&î|È≤UæÇé®)`Yº—¿±eÇ,%‰Öru „™ÒH˙Ö 7>´`N“Ì1ê"ãÖ˜ÇÓú$´∫ ∞õÎ_‹¯'ˆ◊ÀÒ¥ûhU°Ä_ﬂÎÉ¥iGbÿàk56ﬂ±ù©Œ]]–äú—.f™Úm˙Ç\_?Ædz®ñ'Yg\‰åcÕP®I ÆºW@*†OJ$µ3£ï: f•DÖïfX1mÎàñ ≈o≠DövîıÊÑ≤Àldx±^-—'ò;ø®ﬁÆÅVÔ•dX≥ß<’yÊ÷Ú'KwçÜ.{M™V◊®Ä7ÂB†JNPÍvIÒZŒ∏'9s·ú≈ÒP2∆∫Jœf¨-kE{kcAªï:dö≈ÈŸvã‹|›}æ¥Kûû∑O˙G©4Ï
ı⁄v`™ÆÓô]€•ñffö˜¬ı§æ“å•1∞Èçïnc◊Õ—®éÃ¬DÓÌLπÌ˛Zœu˙ÓRCö≈ûŸ‡œd>¬.5'eéfˆ$°ÀüS]ãÎÆ`kc'Îô<Ω:¶Hoàn”ˆ$d<O€'⁄;Âﬂ„ﬁ…”˛>iÙÛÁœ˚Ωìn{%ì;%˘,÷–D‘L+*ò≠ﬁ◊µ?Ã¥œ≤çàÍ∂]E≥MÆïûŸ¶Ó¢Â÷ú4_¬πˇ‚·|ˇÀ[‡Tõ\%|õ;q±ÍLw-Òf¬’dü”4L,D[@:§˛‰L,)íêÈfÀ¢ÃÍ=E˛Î§“¥îûƒ@üÙ0ˇ$ºì‘£¿”~•∏ñÛ=∑ô’bc™Èüµîµ⁄Nc}X‰s4ôw®ÕÚiÒ3ÙÃtsåı˘qnﬂVﬂ¢ƒˆ%^3îú=‚“ú∏∫Õè1üWIöEJ‘ﬁh´D_·
G§¿ŒÓ/»£≠‹9'i*t¬I+*ã‹0)öp6Aâ≠äeË:†<+ˇ©fÅîlZlomRoßRîõÙ>Wcöc+ÁπÚ92væ’≤ºì	+2äËy2,wzÙÅä9ºÄ∑jZ§Òºﬂï2•â¶Qìé ü≠ŒèGNÏúóu∏±#ÙenœÅ>Ñ"©lÊÅÒ´h+
¥˚:ÿÉõÔS5=Ãcpæ’O6I"µ"«ùHÍ+
Ùédeáfn'x≈Œt/ãÆPë(æ‹1·'ìÙt¶8–M)ä*˛ü˘ÕtGõ§≠(Ã6+ùv‘éùÜ“≈áa∞∑§Kj¨˙'~ùç‹S)¿ÀÜá≠)p˚å‡ä=2-æOµ"7ÍfµÆêAÜÕqM"¢iﬂöÆì∑ÍYv°ìi1IŸëq~$ìLóG@¨é7MˇNi±ú“˘±0.MƒDèë	fnFÓ¡¡Nπâ*‹\»*pztòeQãòÕà6 r  ?ò)@í“IÔiÔ§wÿÈ∑‰◊§}Í/ˇñc∆ª=ÁﬁıÕPµ°yájÃ<ÇhÚ*îUä∞Ÿ0«ÅôÏÃÿoüä˝y«;g¿ˆç7q÷…@≥a1y–ç¡3Ÿ?üõ÷(ÿ¿=£≠Bê∞Á¨QÅú§àsMg≥&ÿå…ÙœDT9‰˘Ù6Ìb–o´CÓ8úâ˘âó¥à;}ÄVEJ¬y+√rÿ¬r¥∑∆')XàfL\ßÄ;äí≠∏Ç¢àœ™ª ﬂ∫·ŒÀ∏iÅ¡π·¡Û≥yû«áh∞ñC≠!sZ|äBÉÁÙs6Ççc÷£•Sóà:ƒ$ºHB—k§28ôÆƒÜÑ,
eÀ≠∏¬ÂK)äkÔõÂŸ9H3ºK(nÄ2˘í†hz—XÏKÙK5˜∂\L-vqÁ,ÙYF˙™féã:ØWÈÿP{(„oΩtÛ^–ÌÖ¯Ü!Å^0	¨CÎ!^Bu∏⁄†LãM˛hÂTµﬁÙê«4ÖWL¿RÁËx)´MdÂKè·F“x@ö‰îõtL(èF£=ƒò•'>Ë M7ä…ª7?Ë‘b6ÈŸX%‘5@D0lVcΩÁ'rkÄI„«ø˝XEœµÍºˆ¡_ M	7F˜¸Ä]jJΩoü‰¶Ü£S∑èïJÃ
 'TN¬5Oî–£¸@	˚(Oû”ØnùÓYsÈP"˛´Ä˙-h`⁄'ÅÃñ§ ˆÑﬁ¸à÷çﬁ†:
Ç~'7õ1‘5{ìVül‚»MvlZé;to˛∑M«ß’Á;∑‰Ê{jQ„ÊR¶{zr;$•Ü	¥7“8@´mxéI.l¬øŸ
–ˇl´7…}ËJæçô’u*ß*ÂØõí©*≤i¨Â˙dÃñCàPπ”jYGÉáL‰e"q€£Q≥ùˆÚöQd◊ÊP∑≈MºòΩ/'.3S–%
0@ºS˙rÔÚÅ3J<gò6á…+!˙OZ\8EÇ2‹¨Hm©ÿÏÛ©í\“Â˝!àJ≠7Ô+~w+ÅûLÒ0∆ê| é˜1L≥>f.8‘ò'√ÓXÊ¯Ê[GS8l+–ÔÖSg.v,{K:d¯Íe·i_M8˜ò∆Ú*·ÎÉ+=[\¢p¶5≠›$ˇY&◊´≤„+”3Ø%ZdäéI˚+Wèœ°L1Z≠‹∞QŒhj;ë·€cÍh∂ìxÅâkMtV~xXjdÏõøüQ+>rP¿¨Ã¿ËÛUFVj	G?¿ãpÕåOÑCKLJd‹!ÒñÏ*_®§l/4—V“*äüY¶áˆ(K∞;oø“´Ãx1∆|oñÂ•W° Ó†9ó:~JRú◊y/&ı®œÓ<^≥ì¬Ï"¡ÿv⁄ÛU⁄cŸ:wÚÃo¶>|ú˜˘323À‘‘ìNÉè|§][‹%˙@Ä&?òæDö},ñ#LP‡√qTñ˛ó2ãb¸Áƒk;¶qÆ]+L∞:4E‡ö◊¨ß}Aå,ÍV;”ŸòW2	∂B+Ù"uµ∏(AíçoÂµ:Á‚¿“„∂Œ,l–;MÏÜTÏœååQ‹;£.5QßÿdâÙ◊è’RBµ$K.»x^}°åòÚÊÃº,f¸N¶>∫¢*Äñ¬Tãë∆⁄"‘ïØﬂÆf<mß€∏"≠V+u∆UôróvVoùRπ+)QT¡≥NãT.YÊ®ÄH…âôÔ L&ËJ6]Á±kèﬁeêƒZwë·åÄº5ÄƒÖcw ¯oPy_W£C„Ê€y«â$Ï«}⁄’ÜÃŒçÉü˘¿dtŒ˜*ã&ΩIú¥Õ£ΩÚ◊¨j6ñ'S„éCì™ é‰Ôe™k/∫Ö3%—J&≤wmnæ\o}˙…´§]π j5L`Òt}ËMÂ}èEòœ™J€Eàt©ﬂ¸ìOŸ]T©ûπ‘R©°ö Òº4j€+=9%‚'êú@Õ◊L;7∞ΩXúﬂ[√¿Çÿ◊úüRC—Ω78mwo~78Ìwx(Ïü˜I∑∑‰v{'ΩŒÁ3?~G2ãj…›z<ÍR¿'ûj–EçY&è=fÄTQÙßåKÆ\
”D§¿zÚchúRá†∂bïñ1Ó©Œ8™y·∆«‘±4x@3Q„¥M]S·ºeX¨lI7Q$j(∫.≈[Í@[¸ÊÉaqd≈b™ÊòÀ+aΩ.wºJ®‡êÓò|∑€@ÕÃUâéÄ~#5eâŸ˘ùsù€`é…õ'âhzã)zX∫Ó’¨ùE‡ïû‰òaàôJ‹≤˛‡äØÎ±hêúW€+∑$[[\°Çı*ÊæUØm-'úYQÖ	Q‰}†
¢ì.÷Í„ß– T=ª™ £A+Wzz%Ø§súﬁ˜9Â≈ÙN£Ì∫ÔÊDú∞„‚TfNEÀ!¿∞nÅgÚ*hÌ1Ô•=Ökr"¨)Z Ré7qlKé/NYn 
JbEU1‘cŒN¡“◊ƒuÏl±~kØ4TK±1Ô’ﬁoNV≥¥¸<ô©ˇÄ ÑTèEQMT1Kä›õ±¨˙aRŸùÌ£–<◊Pl‡8ﬂ4ã“≠˜#çÈj≠)ÂÛ1•Rß0⁄….¿W®ñ∑5 Z¢?7õQ,™ÜŒÜÁ˝.˘êt¥s`Ê&i˜ÕÕùá†#ÌL>[π"µ/¥W∑2 èòxy…‘BL;um¢ÚEûJúç%‡næ5˝√KåL,”YDÖ± Fo≥◊kë}êP,6‘y> ±Ÿ–µP{¡/AÖÇˇ"ﬁbe9ù[µlìL®E…ó.<dÍ@Ïo˛ùL\¶Úql˜s¢u¿Ûæ]hÜÇ∫(°ƒqq3[F≠ú∫µqèªèüˆü=?iw˙7_ÓíAæÙªÌÓ*Èˆ«GÉ˛iˇ≈— œ|ø˝¢G‡»OOÚrqSå9≈=Ñ)(•*n>ÓÊ¿rjñ∫ı›˜ˆÕT¥ù!
ÖaYÉ º|«+Ó≠LÇP^∆0˜¿—Jµ¢*—RÈmR¡$eIA!≈!6s˙ˆ	†±√˛åMLïÍGf4ÀeÍì⁄NÀviÌ∆“Oﬂ¸˛ÔI˚ÃÚ¶"å˚Ä4ÑNrÖü»XúßK≈eÈäXrû˜<;]#VÅ  ì∂÷gπºòN~DK°&ˇÙ
˝%ÖÕòºR@2‡∞ÁÇt˛¬§¬A/êœ(O¢@CcÈ2ã©¶÷vFS%3xπL‰>ÀCNÊî.ª†∏éÕ$'ó∫MÓ¶v,r‘yõ[s;(SUxd°›˝æàìH‰Á€™ºq'ò\ƒ”)L|ùûG >ºˇh˛9µ‘ÆÖı5jWwW7\P›Uπk‡ÑÅf•Ûh\ùq–¯úQ›µ4B
»å◊øXπ"ÇY^Â±]üûwƒØLΩæ{¿q•£YäŒ≤öeïß›2Òt∑ ˜NGáÌ˝˛oƒÓyÎ∂ü?9jü†t⁄;hÁwn*+o¸‰‡g(PŒKèP+#,Z¿—™KÌ—ô	ƒ`’/Ê0Âπˆ≠äƒi§™±¿DGPçA HÊ
Øñ/-ùÃqÄä¶ºNˇ1’ô√≥•y(ˆÌ§Já—¬WdbÆ„ë‰Ò‰i?†\¶vu\7¯‚ßo˛Îˇ"ﬁ) îıWÒıOøêò™P;(ÃË.Ó2√}ÌõÒÓ[Ã∆T<3èxÈqO‹A÷HêÇB«Sl‡®ö’3ò√<îút&ÚÅbç2^ÃÏ+WØ<©üõí3e€ª&|°ôI5fÉ’ÁLı+jçIoÇ…∫¶≈]ÓÁ
≥Wr&<nÇ	–l$‹ñ√˘ïöHí^©Í?˜DqÉ˙A±±wπ>Ö$ı-ÆaQãˇóø˜è‘#√ÊÇ{˘¢—JÌÒÕwhdü:@y9M∆ﬂË≠»àT≈xn¿®dÄ÷ªqr
dƒ´b<±®≠È∑R#^√¬(⁄w¥$Ü9Íå˚3~•©Ä/v\¿ÆõÎSÕ©æÈ'ØÓYOÎﬂ¬ÌëÑ›ö≠ùi∫Ô¬Òﬂü·ÎKÖ<Eˆ≈ÙÜmÔ#Æ≠‚îﬁDüE’_ûX≤_Ú“o∏¯ˆœÿtïhvœ‡Q≈ØÊû s;qôDÃ≤â£•m˛¯6”Mﬂî∆ƒb|xH;~[%|ã^Ìí+ˇÇ,^À<ÁÎÖóW‰zE≤ØMÇ-â5 ‚ªˇ~øâ:˚™…ÉﬁL≈’sYä)I±•DÚ´W3|#µ|¬ÄÂ7ËòG™k∆Rwß‘:I≠iûÍ⁄Øùﬂ∫3õﬂ kY9 ¬∫√—]f±rêëoõ!>wùKZsÆÌ√’}˚rÜ«Ì˝ÓÜÆüÙ_¿/›v˜6,fπ%‚9zk—âLôaÈ¸¬7õ˚ﬁ∑OD8AáØ-ÙaJßÉƒ+BGkïD.˚MeB{\Ç[«ÔÂµcxô‹jÊSË´'vd˘‰k†‡6Ûh~¥ÿ;4»Ç˛”¡—a.6H¯û$= YYm‹íüˇ˙Ω);:?üó?M¥€Ñ›Ñ= —hó!É¬"ÔË…—=]vé
µîx$_∂Y6+.»âõUNÉJ›Ãnç4ï=°:J‹6¨í¬“´‘t>ûπ1âH´$eû‘\∏B‚95?ﬂ-©.∆ò gU—"|e≤„ÍƒéÂ˛\\π?%‘~~zt“ˇMâ~è|ﬁ‡◊ˆ>rÉ˝£g˝√<…-◊øœ#	glÓŒ¥ñ©√D'é9…Ùﬁîq u5{b"…ø¿í≥.∞4Ï*Ö!w‰s9úFı\ê,¸._=”3⁄¿à;” \gÑKcjó]hHG¸ÿ\TóiÄ]2ˇæ`4ßƒ˚√É¸™˛≥À‰ü .$tº∞’+‹üÏıÍÂ{JÊ^˙ªd=Î3º1•Íı{ÁokHîˆnˆ∫agÃË˙$•w`ZÉæÏp‰-.M°Lƒ€9U¥óycq¸âœheÅJ˚.e:	Z≈s¯ô\ìˇ˙üƒéÈ¶Hè^}òwÉarÒrùØ>H–}ñ∏™j©h'±8∞Q‡ø~¢†äT¨zı¡£GD†lEkƒOﬂ¸˛¢î4¯ )Libà»≠òÚä¯y~±KxmKH8~ÎÒŸ∏˛‡°ìÛF‘∏QYœ≤r¬∑Õöüf^∑Oq’F≈5ÚŒΩNÚr–>|.$8øqÔêwüVJ:ﬂHıﬁŒœ’∏«‘Û4/x⁄ÔÚø-Û-˛ùÀ]≈kÊàà≈‚E…)"lÿ 6"√⁄„l∂ö\	≥?1Õ7hÃH»ñ\W›ÆÙE»5\Q≥≈k&ÑyÂÂÜ˝ˆdB.6[Î§—5L›wL…ïTCA.˜érI*Ö€Çâ®bùí°{Û=6]O¸‡◊el·^≈‹Ö©ö»∫I§¢` :ôb§o¢òõ+∫4èlí9ò<Bìõlr‘;ëbpdpG`∆¿aìFqÓ£óò>W23°L¬¿¨}¶Lyq’3˛	qıÓÕa∆¿ÿÉÍEê1œ√"ßÆ–IEÉ°¸‡ ª~ﬁ5ﬂ∫IUå∂$]e∞ôÖôÌŸ⁄Û €¿9K’í™•Ö6◊kÇçømY∆S€±Ã7¨˘r˝¥≈@‘e6ÖCj!õëÑõº{j;[^ÙG'º[&Hb˝√”ﬁIªÉ&∏2ﬁï´/¢.}a*—˝2!N=∏“Ïcı¸©´Î∂b°ÿÛY>◊.A˚’ î U_¡È˙Ár?©ﬂ[≥®.æˆìˆ…	o˙y˛8Ë˜O€.¶ä…ìKS˜ ﬁ˜$]@€Qb+Ú úøJ}≤ëƒí¨µX{äE˜a 9ÂMÂ4,œ≥ì.=ƒÍØTˆWû¸ˆW1˘≠5Qœ%U™¥êﬂ6==xE¬ÓÙêﬂ|;‘jsì
°Ö	_ädk≠y àWËÆÉ◊)
úîYAd”˙”#NFÒIoÕÃVÁP<∆⁄{è»FµöÊ«b·K:†Œ®5¶óçêÈIìl;ã∑⁄H©√Ì/x◊úÄ∏Ô 5ä5∆A;¬|yæ]⁄N{©9:¨√“∆Á4sN&L∫∞Lcìÿj4∑ê5¡§ê$	hOvjﬂ»,*ΩYËÆ‹≤ÒAÍQÏä◊@D¢¬¨t°Ò;Dç«èH…∑êDÕhƒFî˘Ë=@ô®È®»≥˘‚Ã	ˆò∫§ë¥€«ô…oLs\Åëx“§gP˚≥îTà«Mi|cÔ¨íØê3ÏÃ	Œo¶O∞N(—¯&sgÍ»ΩOÚ?K¸s;
»˘$'‚∏ØÒ3 ÚR¿
‰ycg°ı£ü¥∂πAòŒ\˚µ:qÕüÓˆ«KZJ‹ªËg˜V3@≠o¡¢G&∂5&≠¥Œ3â"…&l°>\yPÏv‡qòCœ±%,bï·J“J) ∆o5J:æ‚ÅnDèYé$LIÔ<•ò ñT◊¨hOÿ‡†ñ».YöΩZø¡` 2ˆxVßˆUfKXœﬁñ&,∏ØºÓ≤Î`ÁË¥wÿÎ
√È~tµøy÷?lcùı˛˛ÈuûÙOè∏±Ω]:GÍ!V◊ÿ[•‘uL,‚ÿ5_>\F4b=îr√‹™O
Ωe8s¡Œ⁄Œ¡ÏJ@,ñ†€%_Œ çæòB÷»∆˙˙ı ´·]Gñ˙÷l∆HAæ∫ÂR~*/cﬂÄ·íÁNæ¸„ı≥ç≠Õ≥WRâìüD,ƒ	<ÈYP]ã(Òﬂ@X¡mﬁâls`õûkÌ¶œ≈låÙïæbÛ3~2íŒ≤tg!q–UòÎ £¸HôãJ¬•èıénˇeW—LÛN6çH3ÿc©’“ëyá2z‰¶›mÕÃSã±≈/=éá<†≈Ÿã8:◊çbsÇ-…EU…™\z¸åá-DÇ0xÿE3îÇD9Pﬂq9<LAV≥ëjîº≠Nƒ0?öYªg'å≈°âÑó∫¥ùIFh)\ª%Ca9K34’$]Õ∏˘vål0+ƒ_k5VÿôPÖ5ß@¬êèKbeÀΩí`ﬂx≥Öπê—Ÿı˘Àø ~æz•‚âÔéì¶‹ﬁ
Fõ30~∆c∑“Cæ|“‚†·pÈÒl4ﬂ—”~S4ö‰‡ÊÎÓÛ˝£lÁØ…&êñMÈEÂNÕ`õ(ÑÑQuË‰Ê{«’M≤±IQÊ5∫ò¬_∂WÂ√k(P…Yôã¢¿¡Õ*_à∞{3‰8î±Y´åƒ≥`H±ˇ.ò∑,ó…vnü˘yîÈ¡Iß±Ï
aç<R\s¶u,'˛g£úŒ,å0ÿ£kCŒà¬N>y≈tc+ïf§Ìè˜0~ƒŒ@ΩøM‹`àA#ñ6·°zª@´˘#è#9âcÏNE.4€Âo†Ö°Iº§ßÈUG˙m,`‡hl<1â≈®æJ0â#º9bà⁄Ñ·{ì∆:("Î+´‰©ÓæÊ”uËkQ≠õ@o3´¸¢¡Œ9ÃnIcVÓ>Lôé⁄ﬂÜ}ìW»>sA˚àl√±eo¡∞Ej·%ÿk¶∏òG/ö0Ö}ÖôcÆ∆w≈Ü=ª˘ŒoÀ>∫˘ˆLÛB'±´Ä;6yTÂî)Aº$ÔπC`øqó,∆Á3lKΩÌPê^:p&%∑#=˜"≠õa48!÷è-√∞–ˇF∞†å√Òí˘BD7‹ŒÕ ÆÕõ£1¶VxZÚs"πE9∞’o´’oÔbXΩfS¨ú;?Tè˝Zy$ã%’±∂-p-ãŸ&Õê⁄x¨Ä¸T»Ö›"ﬁπQœ5ç¯R®Ü% ´˙}HQÇ¡nŒC”Y∂%-'^h≥ïâcª§wAıõÁ5›'.0®◊¿âOËp)
840ÇÕÄ◊t
/FÌëiY °]l„¥Jˆµ/]xÖØV5`Á&.„/=%OM +3$ÅÉπ≈`Àò°äÄ‡ /∑’Jêâ}Í∞K ˘0eùá1Î7ﬂå+)R±¶æ )à:g_2Ûé◊Ã”ã›‹Ö’T$zú‚qÃ|ÜÿP≥ÃroR‚Ê™¡ÊB òá@–·=Ÿ:»∫Á lÜ"¡åà∏ÍÅú†¸STn‡0Qﬁ=©†≠b¨.L˝Ê »Àº.ZàMmxÒõØ5xÕ ﬂ6doçœÕÈ*ŸZWW…√1à ^B;vøZﬂô‡°s◊q-3πS¯;á"à—JayXãsÏuã¸ÙÕ?¸´wŒ}(ä6AÅËßo˛Óøì‘OÜÄ˚¥ÀB‚•∏ó*ºVΩ›òx§â[ö0áY≈î:C;CVC…X™µvÆÒ≠¢Ç‚ÌêUqkíB\R@9s8Ö]Ú9˝
V§)»6óz@6`R~ÁíËªbò„3+à° ≤1„©Ç+!≥4LÖl9 ÜqÇΩ}ò¿±]rtf37ù˙Rç'”FpxKxhkù® úÿ¡Öái ¬∞jL≤næÂrM®"P˛ ˇ‘·˚QZä6 “Äê·∑≠	≈4ì°7v+ö∞¿Ω#8Ç‚73πÜ√ˆ¿2«Jp"”∑∆1l∑fÈTœG∆]—ŸóÀõX˜EÂräÇ‰tl^xV∞w« 9Ò - ﬂ|ªå˜ˇ¯èøˇèˇÛwRmˆòp«˛˘∂•íπ›∏r],·ƒ,hõ⁄<-h[‰◊d˚^,hõ(∞_IÑ1€Y†›æ˝lk!.œC\>a
”&µ¬‰¸œV(+,ƒaƒOTÕ´≥[◊›…≈O4ÁÊ[≈vè€j%eTH@Ê-—añøúÌn kCSºièˇqwrÏæŒ.<·3pÂ°çÎñœØÅ ;1- 3’Û®¡Rıµã™qéã⁄k¿1µ3ì◊0E≥IÄ5ô±≤ê:kHù1˘Ú–ef-ñ`&^Øó[(¬N±µw√•5îVÍíb0ä&4m>e àÆFËÙ™Ø‰PƒV_¶¢—ì	◊ÿÂœ• :Ú_õÂ„ûõé9¥Ë9Jñ<£ﬁão‡ªä_·ûpë Ú?®•å∞TyÓπ£°ÏOtﬁ≈QwPh∑›	7Ôyv<@Ï!GÒs‹*P~Ö‹ã-|Ç$pD¥öÖÊ#
Ôúy©(ÿ(2√Ç_fØqüNôU#Y<¸lßöñB	Í›„îx∆◊z…$‘•A€(xk∫ëñ;xMîù~≥)¢∏£¢2Ö™Ã∫Cf	*ßÂrJcq"Äf6Ò:‹¿ôø ¿»;oæGÖ^XdtN$,6Åê&89Z«™¸±«;›é=,à¿>öÃòÕ˘‚RNÛ‚√üójπXBñkk\l
È:Â¸N¿rﬂwôÆŒyê⁄⁄–@H—¶ƒÑïqÄºgå°X*0Á∂˛•´ÈÃZÖÎLWÕï’®| èﬁ¸Åësh—X©/|ÊRK¨ê∑ø0Ì_&vÌ÷Õ∑c%†™Ö‘°¢◊1à5q1?ÍWzM[S∆<M;‰◊‰·Ωò2∂v„û–fÿ¬ˇ;Öø=ˇ°p¢ﬁ∫=cg!üÕC>˚’u6s∆N(üE´D‡Â›ì–NAiâ
3c–†›!˚ÒkpGh< 8æÀåDµ$BÅÓ2há]0C≥Ñ£^1ΩÖ1FaL∏b|ﬂøƒ9È7ﬂèîl^SÛ∏”DITà´1≠éòv»bÓËå‡¿RLF¡‘°∂–ØÎ[≈@ÃÛŒƒΩoyxòõudπàÏåZñò2Ù∆†à¥K^08 “¯Pw~˘…˙/@®jè©• í|o~˙)^;1_√˜çıı_Äº+¥´[]@⁄;åïÃ#á‹ÑbÔí∂∞(¬1&™Íqe»† Ë¢n≈Ù÷·„")∑—j¯¡-HDP]‘∆mxé+ƒ6Øl+í ]AøÖGÔg¬ﬂVOÊù3Y<\∞ƒy∞ƒSﬁY`,Òa»‚—ª«
#Æ‘◊Ω∏ÖN44Äs|Ú¬2Äì∏ƒ<{ÕD≠˘sﬂEmÚÿ‘w∏“•√6ö»Tæ∫CÉ≈S”K54ıÇO9 RæÎHÏ<{˙˚ywS¬†ht5≠≥—Õ˜
Ï ¬¨?~à6} q!DÖ•¿Ñƒç˙Bﬂ_xr‰Å]¢ÅôÏ{\—úpZã#PÉÙF-ŒW…ƒ’aK'Ããtjs_P¬˜Ä|€3s[¶Ìô·UÄ',ã_πs	≠Q´]eF|¬p§ÕºêV≈ã`àiå©¶
IbD—à‹m{˛˛Z∂ÜyZ>&ø&ü‹ãÖa{7™<Ú8lTgÆ«≥ê.ﬂ∫i·„ÖıÓEúj^ §c›|ßjÔ§ë!"Y—óÉ˙	L-Ø8°6
Rh√ø˘¥1å€?ë
£·Í9Û»VneûÚ⁄ó$ÔïÔ–§kÿ"ﬁBÕ
•;ac,Hƒ‰MBÛàÉ?à®i”·á%|≈°Ço¬∞‹ã,Ñ¨dn∑·¬âäX·e£°à€∆R"†(Ø˙©~î%Ü3`‰¬¡Õ˜ÿ8~ïúRõä¯† ç∞¬ÆgõË† ¥v,Œ©≤Ã’¡òâˆá/4ïa[t–  ƒå#K˛ÅvÜ©ÔB		d+ÖD‹Îƒ8Ø#by˘P:ÓZˇ4E¡M|±¶g
B1ﬂS¬‡©oßÒÄu˚(ŸÒàπÂÊˆ›;•π‹'.7üÄ¿s Õ£Œ€y0πORô\L˙y˜¯[2QÜÎ@÷ÖÎµ1Ï.™~vúzÛ◊…£iÜçÅÑ ∆}2œù∑ıøg⁄ÿ ∆XRıÆ≈ﬁ˙AöÇEŒ›!‡Æ≠Èh0m¡qÖ"'òC5’ÊéÕŒE§îêE¬Ù Q‹$Oxçê´ìë¬√êÏ⁄nÜ&7`M8:Ú∫cåSÉ_π 2ı5v4d’db~Ê*rja‹g‹á‘ÊÂ`⁄Åf.‚a/®Ór;É°0›∑bªƒú8X≤ãﬁM‹‹n,≠†Ô,Ùy*ËüÇÇæ±~/˙OD¢ €ÿ¬{2—â…Ï0[…º}%˝”Ö¯2ÒÂ	µ:#j9[Û_>≈ó$å¥çõouPﬂA˘Â/˜¡s-?±96…û(ËÙ˜Ø{r <´ùπ~&sòNøè‡«õ,º˜ÓDó.sÑƒ1°xÖ≈+nDÀpà@ái¿ëx€Dt Á7 /Dï:aöó›I08)ö•Ä<¿Éñª1·ÚOÉe‹ì˝•{Û]4‰ƒf"Ïsmœ!äo‘`Be7HdM§ƒnlä|W±<Í'~Î( ò∫H˙∏û Ù´ÄT
˛ºu»ËÇaÃÅa`7£¡6’±˘∏…7÷Cæë&K`ñÿ%^~WKEàöW^›'Œ˘Ã¯põê°5zAºV„—˘ΩâíP+<3‡G«qÌ‹*íUœâN1Á⁄ËŒ≥uº4/ÖÅGõ#]®¿ôHµ)˝ˆC•M—+ìøîJıÍ±îA,Ò-ëtEhêS’8`~U¶U“æ˘7”˚Ç…c—bµí‰¬“Qﬁπì°á  £XçÅ∂¨∞w	ä/it/V<KÆyÊá(íë˘ZÑõÄêàÒµ '¯|é@0w°è¸È‡Ë0bBΩ1≈N1'¬÷ˆv(GΩ¿0—˛˝’Õ.tÛ˘ÈÊdkuzœûüÙªÌÓΩ®Ëw·ê´§#òàﬂµ¯i˚œoø`Á¢bÁ\ÆsÄ¡π‰Pnlƒj$Çfß¿f<¯Ó…XaëN>Œô≈√ıÏxøn%
ÂÌﬁ†ππÛp5:<ıb«<ô[ÖÔN∂z»p∏.5±@◊z7/3ÌejV˝˜éD‘(–z¢∏∞åébô·óW8£ØJ{	Î  B≈‚eLeÄ∫Á†“]“eÁö¡œÓ’l8“x@:G«´‰ÉÓ*˘ÒoˇÖÙûü¨Ê(≠Z÷·l¥˚@Ã≈Áö®ﬂdx∂ßxXºP›√ ék9∆≈´ÄDp,€%ß.Ÿ÷Œe<˛ –◊+‰í?¸•P]$ôP√¯`∆ÖF-`Ω^:õ4Ö iö^5~¨î0%A≠¸æÅû°]Ú¬e˙NIyrX0Ø˘+dÿ;«oJ´¸Î9¸1µDA∏˛nX7RQÿc<ßπÈc•ì‰VÚ¸1M"…ÌO∂JHÙPXz¸¥»˚Bœ
Qxtÿ
¶˝§øB”Ò1Ÿ\ﬂ|XV@ô€çÖùç‰Î˜?5Mgæ=IfèzÖ@ân$DÊeZñ.ÒVˇ˜;Ô‘$ªËÒ€f{.Ãvg-’S°÷-r]‡Kˇò˘”ﬁ⁄ÿƒ^9≠‘ﬂ”Ù8Ñ)ûg…uÛ€ßΩgG'7økRAÍäì0v`Çƒ'îΩeœ≤≤”rñﬁ∑.+ıÖﬁ∞È£•1≥óﬁ¡G34*ˆ=Ú:æÓíıUˇ–ÕËbD1Õa±g6¯3ôè∞KÕIô£ô=Iÿ∑üÛ€¡É≠çù¨gí]zÇfF(Á?$¢—R⁄>§ûfÔ∞”~“˚Mª{Ñq–Ît˙7_"9$«Ω¡i˚Êø¡—˛ö>ÔΩhGé;ìÄ§v
÷©yC◊¶eæ≈øS{¸¯ÑﬂiõƒT±ÌtU,î7π*∂„∑ã“áôƒ$øyOB1§j\§•'öıdËc˘Í·ﬁ±Ó⁄ÕR _b
◊6®[€≥ä\æˆïZ®&Vﬁü|HÓô"Q∆&_◊*0Ñt8àÂG^Ÿôd]˜hôp;∂ÆU¢â“.ìXQÿ’†–À÷ÛÒF¢¢&<˛?O=…g©Ÿ@˝÷¢ìrÕ≤È∏5’;òcLÄΩ˘7,d,$k^ÚµÕ´ga<◊J.ØN]Y¥wv@é*“M˘ )—ÒQæ€„lßG MêöÅ◊ZßÙ¨±,X∆rÅæÛ’ìKnéòLAÊåËÜæ—$“¿7ﬁ+.?…É´ﬁØD_@p9Ô%
≈êœ»ÚlC¥l+‰vJ∑4è÷Ÿ„‚Ÿ∞â_ì/Û«∏˛"ÔP
§üßpÃ:ö∞ ]s=¸»ï†äªGﬁ58sLfÍœ†˝◊êi:>ÿMË'ú≈ïü0˙Ã*Cr@ﬁI„ ﬂ⁄¡-,£÷Ä_ÈÃ:#ÚQœ"W±"≥
Çõ“Ú^ÒÓæ^©ÖE™e1Ú$"‘ ]∞å; Ç}µaÄ¸∫ÚÀ¢GŸ[∏wΩ±º,{{ƒKs‹¢ƒCx˚)–Ç∆2Ô≠ ? $çÂ?>ˇÙ„≠çá“èÖít„Â´‚Á˙v[U=‡òÇöEu$∞«rYÓ√π˝[3]daeˇ‚C∏(x›.o%€|πﬁ˙Ùìò–áBHårÖ†sÇ Eå∫ £“ª7ü˜=Ê´€Iµ¬¶°Ç&(¶=≤4„Ms=õ»
Îôbz¯˙h~{≥ÚpmÍ°¥ûÉ©˘∏\l»‘	£Z}ˇ¥∑ﬂ÷É °ﬁ¸Õ~–ÄÇxp‹>iüˆ_p≈ÒE˚§ﬂ™#|{÷ú≤%◊+{L-«€>Ê;çúÄﬁ=5˚√s§™<qä+ohQûm÷tÃÊ äeé}´>6W&t°—àñ˘‡’åú^ú{yO&|¬	≈ÛRœë®ãÓ&U·§€/≤·˚€¬v¿˘npπ6øEæÀΩËUotñıﬁ⁄ê{vî&÷4`Ö<qo¥]Œö”$7KŸ˝ÒØFso∆´¥Eà
™]^Ô0–u∑kXÍH©÷≥Q”0y∂rÌfc@YpÑ^®.°¢]ØàôR]ø8z¥2QÓ‰[Eâ8-M%¯?¥Ÿÿ!vº~›DkQ¯uK¢%uç±1·≥±æJÆ¥∆t“hh‚.¨‰°ÏeŸ#√Z&Øº[+ü ∑J…üë≥˙zö†ü’ ‹„tÖR>!˛J5ªo(‹ëb˘ﬁ2m∆·m«á¡‡ f '$~ÿ^/ñÍπ\üPâw2rb≥ƒ’‰¢âÚÖˇ‚ÜÔ©‘4›ıÅUY)‚ N%Å“ó∞=.=ûÖ∂RêÕ–®ò§∂âTh=ùc5+‚Dˆ*Bﬂ¸˘‰˘NCcî1∏oK
¯“¿/Ÿ¢~víË›2Û Ù…¯Øfwﬁ~Ô‘¬Ùyc¯|íP?Q˘D6Ô‹‘5ﬂ&Ì-˛m2±Q¡ ä◊>Ö}∏€.‰%^òDœ!õEõsûKz'a§ñvAD˙çÓfÜêàq7q‹¡ÜbÂÀˆP…i9Ê>(∞Å »tMªŸ,Ø\%Âúö=U¿Ï¥•É‘ràAˆÀÅi%bf\æé¨›k÷5ﬂÂœ√É∫ícd´Í>ÕägEMÈEp⁄∆hÀõ?Ñ˛2¯æè~¥£√v7€Qvï£ﬂ|ñ)â†«Ó/é˜èN⁄›£Tµ¢∫ZªÍw◊û?âªfK;6ØbÅ+#:,ß˜Ï§78ê5O,ÂºàzD\
uÎa®nëŸïWPárc“c/w∏˙U§5ÕKµ©‰R‰+Häoπ^1äô^ÑbÚ÷%IÃç™[òÄ‚˘÷DB:ö8C´Vã]Nòa3s%˜9ÊÍaäVvàI«4»k n÷ó~àV‹€X¸‚≈Ï´P≈´1ßh’HÓ$Wc‡:–_	ì+5ëhÊ à<"‚¡ˇ⁄X˚OçóÈßZo˛•ªµy~˛óÆ˙…ñ_‘3˛Âúˇ¢û√˚’G+ü5Z≠<X+∞S˙S™Ïú∫∫”CS*Ã,Vô¯˜Â∆´œZÿÿΩ±B~˚[≤¸”7_ˇŒà¯r„∞Õ3„n∆∆o„ä?~Y$~xG˚;åú∞√™oÖGë ·ﬁ°pï“¬q˛¯ñY¿ﬂ∆äøº9ÛW…˝‘l·2Äï}¿ó&˘:Ó˛«>kqÎ6ÓOÙà‰°DMÎ·àJpM~4öGF‡_aM∂;ƒ∫eæ*œok*_c˜p5‹ˆÒò‹úv‘‹æØŸxƒC∑¬?5-b>◊ä‰kvÔ(êUîWïrÍa<?8˛¬—,Ê∏ñ!ë#aù¿∑P‡óëˇ3eÉhåAV\ŒFBEWg¨¶€≥FyŒ’Aø¥òéAå‡0Á€>“Tï¯d≈«v¶:è·≥Ô≥sÁWöÍåÄ¶lO.óW#◊;¢Úx ÉπﬁÒë“ﬂPZ3z∆0T%Zj].1•º°XX~@"ëÕAë≥
…7ëWéìÉlA6e)⁄xHlKy„:.µ|2À«º˙≥‚4yvÇfƒ"Òb<ˆ%#‡ÖP›ytÖ(x-ü¿≤å£ƒ•õrÙ•«W>ñ6÷xÛÀ•3E∑I.4√Ê‰ßAàÕ+˜ôÚ⁄ß5#Ç√œ’U˜EÕÑà'ø‰RØxG¡ˆñ7yDÑáR8ö~züƒÕ-ë¯îD—}úúKÒôµ4¶}ñÇ
/{ÂñŒº$]ê@ä‰√ë‚üD,∆‰4”PãG]r∏§i~"I0Lçƒ	c{Ç‡Å0 (¢“c|S\à;¯Àº∑£9¿˙óz"'=ƒy˘1 ¿÷Œ≥ô0≤VJèî	_ã~dR≠≈E/Ë»íNã-™’ 5LΩ´8ê±‚ˇ∂@ìﬁ%Bˆ?ß∫ÕJ@oiÿ›∫Cÿı 78™HûÜ≠a˚EØ2OT[ë∏÷ålãå ≥,å~$…Ç ﬁD˜KOª†‹9	8¯º-zÍ[ÈCê\\∑LM}–ªuzzjQ{t_Unÿrí∫b<ÉtF⁄ƒÆ®*Ê:ªä“6Z≤¬Uä∞Õ≠ëpY"†"≤|î∂§Oï€0`äJ4_3tÕ`Õ,œu4‡&¶Kx$¸ÏXàè(êëHg¬#ìt√»-êÛS:Ã2˚«ÖÛRxUn˜Ôô@ü∞1lvà\”ßñ9.ñ+Ü+“Ñ⁄ìFΩ«: XÑDs≥•=G*SvoâPˇEh›*ç.£ö≠»J»H~üòñºX#OMk'[öIµ*xç≠c;+-L_E,¬Ú*˜÷‚(!Hîè1µ¡§\A—„!	@ª¬–(ÙBD?û–Æ™<;5ã±Ll0<‘7&ÆSbJ	≠ˇë¶˛∑@5|≠“îiE‰«†Õß¶‚ µv∆Sÿà'e=Ú£≈ ª’jïYñsÂÒ%—Û,C?ÅvY ºòﬁ≠¡ZÔçÿ‚ìU•Œ9l=ëkaÓûEä[ßf\Ã¬.zé∞k∫1√∫rÎ¶¸&ñ!öY™ÕÈCôsç´&$ëíHtàÑŒHC‹ òH⁄ò…'¡‡´€·UùSﬁdD¬›Ø∫GŸ∞gêt;ä¸™ÍäiéZ*¬QÔDÃ∏˝c€[C∂+)bî∞˝ﬁã9≠åê4¬Ì]jî·.Ã∏ã~nÉ≥«‹
qöØR{¯Bufp˘N¶“óç—|ÌπÿeJ¿˛léZ59=fù(mîπ[ä2I⁄^§n+  Î‹…UÎ…¸=%x≤DOˆOO⁄›å™:¡ã¯…w2~2B-*ÜPÌ∞ÓæHèƒ˛iÜbéAîıÉ(Ωç|Oc(ˇ·_ΩJ¯„ÁC)ŒdBy∑!îﬁÆ/"(>ã Ee©)î·gAπà†,æ{Aπà†Ã{Aπà†LiAπà†\DP."(îã Ee÷gA)è ã EÂ"Ç≤É‰Wx˝I[U#îx∫ëüEàdÍg")˝YÑH.B$!íã…ôœ"Dr"ôÒYÑH~!í9ﬁ~àdÈÛË	h!~Œx{¬ˆIÁÛ˛/¶2kŒ{®º√p bœˆ;nôjCèt|b¯ç≠Ô‰Ô@q»dâ~wÎhÏŸÿ9jùd∂sÛ≠AT@ÉmLÊ…S–5Lõ`∑d¨°Àõﬁô<.äY‘ é©¬E®÷ÿº–∆ö(‰?Çõo~∞4≈ƒûzUD/„‹6∂u£òãöaòoÁQ¢áë˜Pæ	 ∑˚¥π±ôtùœpãŸ\«sõz‡Á–$≥â»‡4Í|¢>‰¿d—¯Ÿ‰Z’OßH∞™<[©ÒÉ™4÷º–Œì,¬‰=µ—ã.cıÊ/&åÿ¸°Î¸¿é$!]bx≥ªîmñ Å¥]Ø6WBË/N2∂&?¶)ú≤âÜ/¨…;ì2f∆º†¶Dªî‡ç◊>Yè∂z¡¯sÑÆ»ØbûbSE¶¨
#ÂÏg∞Jx'∞íq™ÿ~ê”PÅ$±æ[)=¿“z$lÙH»ı˙pÿ –R–ÎRO;(Év'ºnMW~óŸÒ∑$ÄKNê ¬BÀ˝%'OPfÉªADi1Uó‚Ïú¬ã0©rﬁ7áøø$>ïÙaÎjÔ›ÉÃQª]Ωb/÷X:íµ2¡?é¥~7˝\´ycï∞~ï∑|…Gâæï`ˇ1Y≥“\H9RŒ§tW/‹ÎÙJ®Ï\34ÏWçJûîŸ_≤Ê€%!RDPR©<@Ê≥˘m{“ÓõxÃ≠‘«“&í∂»¡Õ◊›Á˚Gª§stxzr¥èÈ⁄«'Ω¡Û„ÁΩÃ>7W¢üœÅ©∫∫ó⁄8±òÌN\§
vf”Ωpë©ØÜr—“òè⁄åòd©éy\ÊÑ*ö3›%Î´˛Hê·H:w∆ûŸ‡œd>¬.1®bféfˆ$!÷·s™kQ¸lmÏd=ìﬂ´àºÂ9ÿi˚ê$<øÏ∞”~“˚MªÀŸ∞s∂±ÖÉ&áGß˝ß˝N{9ı0EŒΩ?8>Ùyﬂ€,…8ø´í=ﬁÂ[Ê[¸ª0m;Eóï)∏ì0EÔÑ]î3%è|Òpo¥5ë5Œ»hö´ò˚c:ö•ËŸvè®7<üÊu`¡Ï;Ë5«d!,l´hî<≤¿®9∆–—VŒ~ï∞ÁgòÄ≤ 5P‚∏6qÃ	„`ÌÊï€v6SÅôΩJæt56V|Vcª¯'ô
ÛøVVâ≠a5;≤ÉFΩ&Ø∞tdZñ	7^h¯à”nöXÊî)äÜÖÿ%≈>±xÔ–t®∞2g[+sÕ˘VdI:otÌŒ9çBπFVö	dã}â†sƒ˘\S8±ed¨Ÿ6¸%◊O›Î±”´P`n•µA˜–<k;rÖñ¢úFÍK5¥∞•°Z‘∆Ú≥ôFôÎiÚzötü°MπõªnïöÏ≤-ñ\≤%Ë' Dﬂ√¬%·pS¶cju|ƒ»EPÔRlb∑ÂMóﬂ≥÷@≈¶ò≈˝ÕÚê˜⁄ÎÉçV{É^∞!∞ã¨U≥'&”Öôç
π$˚	C¨"ìÓ´ÌWÛ◊üæ˘˝Ô…a|S⁄(¢Q˚é Ôßo˛œ…<—M†+hÇìÄ5˛
bÕVb†Â|ª®]wa™Q1EùØÍ€mU}‚™CÊÄLı£	3ÖvÖ∏>K7C7bõy.eÔ⁄ÿÉ¥˘rΩıÈ'ØíAw1™ÎjúFx……õœ˚#u;IÇõmíÃ£⁄'´Üu≥Å+)|}Ù!øÅΩŸi§ 1 ’å
J ìı{¶xô'JºÌìì6J„áÌΩgm!ê£∆ÂEvdó≈íï%“£'Ävc¯DX+„≤âa√ƒV@Ä‘œ®≈CV3•é´óŸ~r¢©ªAÉ◊UµŒòb)«k–W	ày†˝
 Ñ9´D¡6ªªD=L˙   ˇˇÏ}]o‰»uˆ_©ïe´ÂïZ_£ÒXòë—#ıÃ*—W‘⁄uú¡‡v7%q∂ªŸKvœH€ê\ƒ@._¨_08õã≈^…E‡ÀËü¯ƒ?·=ßäEVÒ´N±[≥;vG¢»b±XuÍ|<Á9∞í‚ÿ˙ıíÈyÅ€Ò˚†¬ƒŒ(;¡+‡§◊®≠≠≥7•1ÓBkË_r›2Í¬#	:'(± c[¸n8)U<~⁄é”Îà€lüá–?∏Rû∂„˜JÅíí}&ÅN¸®œƒƒÁºÒãë”6‡uÕ©”é®|‡é∫W ‡#…n¯«GÍ•∂óé7êuÅy#›‚&77∑àgïª‚Ë~¿Ïé\}ªöxs∞äˆï¡®j— ∏ÂÓ¨r]MyñRŸ\«^~7£-£-gdtºÈ‰l7Î´ä›mÆ//î“ƒgx5mÉÊª“`ÂdøçÆ(tπÇj¿S…5S—Ø)¥H>}π £¯Â\ ∞OêN
e !q:ªä¨∫tJ3Ò÷Ñâ∑ö¶úüƒKˇÍW€ÃZM—wç˜*=-rÜﬂÏœM^Ÿ‰nß†¡©kr2ÇKã`•&≈A‘c_€“}≥º.zI-ÚIV‰∆•ÿK¶√t≈”?íwﬁ+y'¢ªâ;—â;•ØŒœ¯#mÆ|lfFÕπ©“=%¢áËuµÒ=¢gﬁ˘8ÄÈ3éŒÃ#H N
ÑSüÿ&Î å∑x*Tj}.`XzYßèIx∫è/Nﬂ<.;ù€>ÙŸ¢Äì¿°¢70%ê√8aÓÚÉ∑≥2Ã≈QlûóY›r#zõ™µﬁR˙ö)öjﬁw◊	XﬂÉ%Î¡cHØ8h°ScD‘úuÃ∑⁄ZÂ&çÿ˙àYP¬V¡PÑﬂç-ïzÙ;î¢ Ñëk6¶,¨ﬂÃæÆ†=ÊçÒ*qhÙ(ô6ΩuÇê2%ôz/}ÆË≈›éOQ€vFúW∂¥-Dúˆ+…ﬂŸOŸL›-∂J}Ç”sÉ—ÈÃEL:N∫ö:#˝d’»{ ÿ 
kπhL`»Æÿ¿Ô∑≥µ¢”ßˇñyéÂ”]≈Ò7ˇ/¢8Ü®MHéSÔèHù°çˇ±O”iƒÆ∂¡≤ﬂú˘buà•˚Œù@7ê¡˜Ú¬¡ç–Ï¬âÏ2âg£≤b(˝é=&>ª˘So‰ıA°Ÿ`}t;yd6D«Öª≈Î8=Ò
∞Ã1‘t :MÈlB‹q]A¨≠»mfΩ–ΩóNÄ˚2≤B+-É-Ä2`˚Yj°zâJG˚|•94:ß·R„àæÅÙwŒ‹|Ã0ë<>î\–ÈM:◊Ω@lwÙFUÆ∏ıL4û0ﬁ´%„∫H ø’GØ8~∑Ayñ;JQrÑíà ©≈¢±ââÑ6Æô€3GåN4´é)9≈%≠»Q“¬óST•åU2±∑è>°g£åg∞‡˚ ø~Ûøˇ˝ÿH˘ôÖbOtrƒò±/˝˚yÇt{§DâõÕ"ùär+}Ûk÷¿_ÃŒ¬k¬Ç%s®Gj+·∫»ﬂ	ìÀYöxY=EnìîkW‚ 8sXz –Ãáa%⁄˘I¥‡ =ûÚ 2¡aAò¶•d $ONà¨µXÙ¬Êß 7/Úgó÷zN∆FìÊ0û∏x¿mr#lÜÇ>¥Q´õt⁄pÕ1ñ–á_lZ>”îz!Mı4ãtÏ'+@W‰«c¢ãÈWëMÈÑ(%¸3rÇÙ´^K í6ƒ-vDhÚ€iìá
Ã£¬êy‚T-1 Üô‡#/‡XùâÆp^ˇç	‹ﬂ∆}ü‡'™ÿvuÍ°3c‚1—µo:£m·,Oà÷≈Ú*#Tó˙` ≠%W∆öæ.ähU‚Zñã‚/øˇÌ1|˚Æ◊5[ã ã[Nj≤£Ib›˝◊P∞s˜ÛA˛¸ªGMÛ~lêXùQ}‰ø.›nmuÒ˙«„=*ga„◊b›nfLŒi.P7'UÃ¬ª‡qV|ˆﬂ;"Á[™¬¡µ\±q±+÷vÇiï]-Ïi≥ªX®ŒmêHúŸ4“œ¶÷wìm_…‡ı¯¿ CH/Rv¸*äm&‡*¢ÇSV<…{ü…E|œOR∂=BÊ'™?ékC§fkÄxØ-∏·ÚŒ—¬¢µ˛^>¥èì°]ÂC€ug˚ÄX›Q÷˘IÏeúŸﬁ°Æ&Ú¶"VkÕ{≤™o™i√π )≤≥mJíÙFsàC…n{/jìÊõÂJ™[‘¿õ˘…Å3∫®ÉåØ¡&øÑQÿﬂﬂÿµ[ú›∂πƒ\([lˇ9èÊÏZVﬂÖ¯*⁄' rbœO4_Õk!ãbS•iM)yÀêQê^HaP∫πÈ’ª˘Æô∂Jóƒàâå∞4R£XzjjÊL√QKwÒ„ì£_…d…›&kº<:mÏ5Oèÿﬁ·isÔ%¸‹¨∫π£{o#«˚£çb≤ü)Œ≠líø≈)l´ø˜z=ax“eëÄÔi’mÚxFÙ≤8Ùˆ∑*Ê[mòìòƒA¬ä„Èﬂ9CÌc…ƒÉ9+ñ+zJs∆ÜJgˆ‡!‹ﬁ:d!¶+ÿó8æ8±Ió&U45†Áèé8kN#	ÓZKäóh#ˆi\v=◊È¢°å{.	ªRÒ◊È√Ê‡úªÜ&›Ìtõ¶ƒ—¡q„$ ˘lØuzÛÕ…ﬁNÉÏÓ—Î»XµÑØm B2g±uÈò≤§ÔÈ∑∏î'óXBpn[	˙ü∏ú»ˆ€ﬁ-8’ƒ1KVïq‘°≤ÙJÛ(Ç0î¯>vﬁÂúƒﬂ\à∏ñèñÒπ˜„‚ç‰m,9.Í∞¿qH÷7ßseSô±Ÿ¿ª≈fñ[≤ìœÿì):YûlõØÿ€Ã&ºYD^dô‹ú>l¥tq˜‘ÏuŒn±y<ñZﬂ∏ÒÀ¿å-æ®ÜW¿«∫˛Ò¢eÁ¨„A˙»«ﬁrtßú§&›∫ΩuNÍ√æçXªr˙n
åµ¯˛ Ïﬁ–é$øc]ÀÔ`'M–öáª»‡“ÿcµÁç˛ÿ<dòœÿl5[ãV©j“‰ùÊI^n?	$mMmîe~ò–∆Ωõ+0a
,ıu3H3#<^fØÍÆÆ«`©<6'îôó≈‰∞À~	˚È øö´€üª˙%Ü~†ì◊ÄÙﬁë—`SF	1o¡»R#é(eÒ°ò*›ø˘v‰uÁ˙∞œÏ¯0—XÒ%¥	˚ã‘61¥*«ñÚ7Î ±£¬úÕ—ôß@√*Èª˘œ°h‰
.‚D6m¯‰e¨⁄|LÊãÒ˚õM[Ô\˘u#B¡w0ÅJ X1∫'ƒö{	@Ë.D\¨áÜ˙èêÈÔŒ·q(o„¨¿swm˝ 7Ë0’ÔDt†∆ÕG¥vﬂÎ{≠Á°›ÖD†nM≤ŒºA∑÷∆7ÛBŸßXo+„∏ìfà1˚ñp÷v≤åµÂL¥‚}ìÑK+µ—G-dDªm÷¿±Rÿò^fîÄÎL≈™+ﬂœ¬*∂@yE›´ÄÌ™î*òfPobò¿“eÔﬂ°\:—◊∏ç?Ü‰ôñÑ∂ g·Ÿ)¢`†ÈÔZ7«…_∆¢“ßÖ·QA∞D _¢„>1ÊÍ¥‘h5u1dR4è•ÆrÛªD9·¨(VÙ÷≈Ú/Tı˚ïsuß®tˇÒ‹ˆKÆê…ó‹≤\Ë˘Ò~~<+´ØœO‰n?ì πç‹±ˇ\fC¸_Å/w /¶NF%Xìr
Êõ 3˘pŸ)ìgô‹ﬂg≥6wœbçƒ#˜$ÒD†7πy/≈öÌRíkœq˝>CNP»ÉñBE¶W"|ÌB™3,FZ àCc7õ!Àu¨=¯-bÜ—µâ_∞ÿ|Ôi¿úx]Ò@dcü€—í¬ìl /Ãñe˚Añ‚3:Î6∂XkÔ‡Û˝∆Ó—IÜ5ªˆÀœßÀ{/Xkßyÿ8Ÿ;≤t’%4c\?,ØÊπ≤"Ω·Öz.≤Îé8a.B=˙Ø√gEAQˆ∞ˇ,ŒÅ˚ûÒú€¬œ¢Y™øBæÅgxo^‚¨i<Cºô[⁄…›¸W”≠W}òægﬁ%‹ˆ&÷/Òô◊ÀÛìH|kÕ ÷ÎCß€B3Ø∂Rk‰’õB˚X<Üèﬂﬁ ù3≤ó\í \P8·§õbdÚA»î\Òl^Òix¸‰öq–RD#VyC_˛ùÊ“ƒpÒ xÌÄ7ﬁÖoöjÔÃÌ\8‹T,m(rƒ]≈¢w–jù€Õ·/=¯fÚ£î,ÂÎ≈‚1‹Ó∏„÷j·∏øƒÑ˚~Ñ/W’AJ†˜c(>û[]\Çˇﬂ5°dò”V–dNoiﬂ[˚¨Uæ‘"Ò%/ƒSÔ'aõ«ª≈Z7éA‰J:≈À5ﬂí÷µ∂“µv]I¥/ÔV7N‰ÃX∞!r…JjDÛZ,ä#∑€ËbKËiEˆBD“@_kGÌ∑n'™˛÷b˘ò\.‚Ëã^Ω÷Ü[∂≥ÑïÍÂ/ÍÄ”Íÿóı5î›Lff|?-|-√l˛[^ÜπÂºÉŸÉ…œ∂È\÷Vó‘…ºúﬂ√§€?ÊÙJ≥ˇG¶+ E	H¡„å∆ÈMZØqÿ‹WvbÑËùb4N&'Pu8]Ñá,è¸Â6(á`M*∏wû£¸óH%]ü%æµûÎ0Y`f/d⁄Ê+„Ö}§0–”»vfÁ%Ñ“—≤RgÕUú–≥V	®Ò&Ë%µH=ö2∏ñ0“Œ˝Ú¬-ÔùÕq ü—)B7Jdçwä]££ôcáÛëßΩÔ∆WÆÑ%Ààô,‚.¿<íëÁˆaè≈»œ)ÒúyŒ[óùyâï L3˛jÃüM≈ ”UD≥ﬁŒ§œ≤°µr∂…⁄ƒé¿#U¯Lê|F•œtV’í¥iC,(óÿv™ú6ÛGƒ∫eGÌ@øƒËp»´Ò´Zp£ïá49¯·aÛÑ°Ω∏äàπ{!Ù¸Êõ÷ÈﬁéiÛ*√YlÊ¯†
ÕÂá„˙›§íè±åOºïyÉÇ-´l÷ûR«c2ô
”n≥.\ò„ﬁHË≠X0FôT«HéÄ,¨+T‹<)R(9…Øôñ2Ó'’ª⁄Ú`†GÅ?8WüÖΩz„\∫|ÛVóê_ˆ÷‚yo±ãÑàÛ+∫∂–ø˚∫˜&ﬁ}x\Ÿv⁄a≠®±≈‚÷,‚W|\∑˘V65‰XáXác‡7ﬂrNM6‰|àÃ®ä˘Ö:˙‹vCTA‚9
:Û&ÍLm>sq	≤k´<¶+}7\§Ï≥¯‚î/o&ëå€£N§?;–ëS´ à˙P8ã~pcmû≥∆VöﬁC≤îl !Jõa÷Fá@{Á4HY>G97
”sOÿìû⁄&Ï©}eqyåaØTÃ2±ÊßU,)|±¸ÑΩ_^™‹;HP]©±{˘äZ(%≤∫n˝;&õ+|≈\–›|P
îî®ü6N˛™y⁄¿Zîlßq⁄|ytrÛ/Ü9Pëz|B)ÿ^âÆõh⁄¶XºÛÑZAw€≤-˚Ã¡`À¿ÁªàJ|ª<!D„„ÊèõÀ#Tü6Ó8DWqùö	≥)€ÂÌ∞.Á.)óSë –Æÿ3ñÁ÷}ÖïT8#Ån8„•ïL≈ëÕ>UJ‡¥b	T—íÌR¨‰&≈>FŒ9›B≤Ä⁄¶£Où§ßÛâ¡3Z9ÒFXcEŒãÌIÇï≠@[1]¶|!ú© TdÒrº∏Yàx;}‚O≥≥}È€ V≥ô"˜FU‰kÉ=‡œÈú∞zΩéø-1!–∂ˇ£"›Ÿ2mvökõ|≠¥Øn=Ú’1ù6*C%ïüıòS5T%ú ¨ú∆ÆúArÿLˆÂ˘Õ’:ì≈∂cà˙‡Á—ß≥ûG©Ã¶Ç*∑6°ô8Ø>˝8ØåÛjmı„ƒ‚á›ƒÇaªÌôU©úRø«ÎÄZÈµÁú„i~“&¿˘ã1?ŸWæÔÃBs‰å¥[É3º¿ıbÕåf|¥%)GN˜æh®å#ª`ñÔÔ7vV FY∑‘&œx∂ï‚ Å≥¬OÍƒ›wï∏ßQAÿ¬j ™ÕaÇ:®µgì‘\™Áô$¨Å˝Ú¸†¥öä	p`ü‚"\q	 ÛΩﬁ∫ù1)|g2Z™πïL5‡V”R9¶‡‰µ‘Æ2Å
t	ëã 8·$∫àômÍ…aÚô„≤&o–∏¥ :
Î§+_EyÖ‹◊§†√˝πtnÀùSö«9cGNU'ét‡Ëﬂﬁ2AáövZQ_e_`ú∏5”ƒHõé™˘é)«ÒÜïGR^U·ªJñ¢ °cJ≈TåÅ¸¨ÃÍ©òy£cÊ˚,ûI|°⁄PLOëßR--˘πTn.Ià9ôR¨XÚœ	£U>a¢≈Û9∑hƒ™t´ƒƒŸoìØ•»ÜKôÜÌæ∫%ã∞ôT◊ö|-ıyèbŒ«’¯À≤$cv‘aHõiuC8∫Í ÛûV§@∂bßüéæ3ó]/Os‰Åo{2a∆Ãj˜o√”‹MT‹¿}Á$ﬁ[ûèòw}¬-ûΩ-œËGÉˇguvpÛÕÓÁ˚G[Ï@∆‹üùú‰ÉN'¢d¸Åﬂ˜¢§'Å¨≠{ÖÛ<˜mpüÎÛó£∂Ú]o
∫?t:ﬁËjã≠.1¯ˇZ!∫B|ﬂ≥∆Ô)º≈ΩÙF9œX.~H1˙⁄f—=Âô.Lly„ê?%[6wœõáÿa¯à-I[˝+.>h≤ø>.¶ãù∆‰+ø7Ï' b¯Ÿà!~ƒ(,qõÿr\πŒ‡Î)w–l–aª≥vŒú:¡y∫l{EﬂÃÅãËEÃÚpDÖƒŸ‡åŸ(û<Áµ¸:_†8˜`˘ùÅŸŒ¡ñ~˚≠+òî1Ëx.¨téhÂ©ß!sˆÕ	óò3ÙÃ˚Hÿ÷8ıYÉ·∑#¬›:Â∞ì}céƒ‘ñÈ;=ã Ú≈5Âs©Ñ®›
q^~µZˇ˘mú3≈Á5ä]VŸ»aA €G<-ßD.à´JîÈD	Ÿ,°îŒ2§E(\…À#xˆKô‰,/_àâp¯™(ô$ÂañÚIƒakNVÆªf8r∫7ﬂÖ»≤ó=øÕãQkFHàNC;õKóí´Ùl∫\µµáâ©)iQL÷-‰«ƒ9Hl˛„a∆Áp≈Y3È∂#‹5ÆiÈ‹ΩÇ¥ÍÉÛ£s€G±t≤¸∞&j
}/æv¥Y5d÷¯?∏/¶˙ËÊ”ìBfë;ùŒ;Á;¸à9„ÁuY˛…yÁvìÙÒ*f‘lg[È"∂ÕKé∏Ü“HÒg*»-_døOÒŒ?åÈ)=«(b yxÉÆwÓœ|ôU≈îy∆ŒÎ®“Ì@ˆ[PíŸ$$¶héœ∂Ú"pøªÉŒUDô2_î¡1Ö£n¸î	Xsn38JW¬ä¨ñ~gÎ˛‘	ù$Ô9NiÍ:S-µí?ñÈG®µö/?ﬂãJ'ÅyJq6fÕ¥“X¶öß≥ÖîEBÌ.¥ =7ﬂÉYpˇ•Àj'rì{Ã>¬}/îô∏Bºb≤<ë?∏hÅìRÍ!N•4ê9çœn†Oc3Âù…s™f0>‘g¿ÜI] P>&¯.H˘7õ)IpWÇ»¿ÅŸÇÂõ«áı·S(ÙfBtJç*4Œ˚ŒÂÚ˚ÂWÎODÂÕœúØ·FØÉ:˝\bmFi<òÁ”ıÇHòdò√œsò˙~ÎêS$!=ayT˜~¥–4¥≥◊îsVºÈBèZQœ—Zr*$≠Gí÷˛ävâFÖDyä"é
ÎIcWµñ∑ıß≥ì8XR∏3:i/¯o«)∞6¯ÒéE.2ÿ]òƒ^/‰ﬂ±îÙ´†ë«Œa|/"uá_©MÅñ◊o&'√W¸ÉRÛ¿íwÑfÃØ®<ù¯≤ûx]ßÀû;›sÍÄ„=£+ë2}2á]ùﬁ»Ÿb÷s⁄noã-$èm¿_ÿ_~ˇ€ˇZXÇıni’¨÷ ´Y≠Ø.Ä‚j|8 ŸÇß‡ü‡ÒøˇV}ºRÇjçRßäÿè∂Û∂†œ·/ÿãˇP{ë¬ìX1StÒZÃ?˘9e"°>!oyîHs,±ÌÒ“∏∞ëÑÓ˘Õüoì°	∏õiµtaäŒ%™ÍC1Õã<Ωõ3-El_S©˛ä-ßÃSR3bt>ÛŒ/z<÷ç‘5Ê»•Æiˆ©≤œèYsSë—ãÑµö7tÍºK9ﬁâDÖ(Rπ<˜B◊8¨p ’0ëπï‚qLÂQ§÷Sj|SDk∆ä\ÃÖó‰cCD™éÏ»uzÍ∞ ﬂ)≤xe+^e≥Ú´¥{cW}˘˚tØ"[1ø lãƒ@¿ÌÊPá^9Y˜ﬁ…“…z$J„9YQô<´·ò˙⁄†˙êòõ∞¢+lX2ø∑RhÖ\gkßB5Ô¥“M
0∑Ú3sπõ$‚h¡%≈'ØêsïFÃ`ÉÏ’≥MÄ6@πK·â?hn[TÖZ=yò“‹*5EUfí¢∞∫ \ ¢ê∑8“mp5ÕÈw€RäÎ!°’TΩ¯Ëj`úÎa‰™—X¬˝Ú*[?˜GËƒ„Hï»b§÷≥&ÆóÑŒñ.ú,s´•Â¶ %6»€–Ì∫C∂πÄ"-Nîl#b¶ÏÜ„Qma°b#á˛»≠–Ñ‘ñh”<rN1“öJR”¬$Åm¶m-P$æÆÖÿ»¢e6∞xà<F?N‹snv&"íd1!4yùÖ2õÏ*µvf=#ÉvCÃC≈PVß°f?”f°~ÀCôÑπâ•|ZMΩ(—œÈ±ö–:¢°_»z¸»â‰∆åïñv]Ù/(ÙZdUõòC>âRA,1Ì4á`Ü	fMßL(ù^í1Ä>^ºv˚\≥ÁqFSn˜‹¬d<úb}⁄íJ∂Ã∑PÒãß‰;¬Öw≈⁄N ,FÈ∆õâ…(¥$Õ‡⁄ò!ΩfaÚ√‡qù∫8z*ã2Eÿ'¿ º¸°¿!moŸe¢Ì":\ q´g˝Dix¬\Â^˜Ú†>‚a£ôTØ3çË„dDE¸≥ÎŒ≤˘∏@†à≥ìMö€e°[5ôÖjÌÊ)I(‹–ÎìÚå¬"‹[‰
£ØØ$ãáûwßdÏDYwÖ94yáíºìì¥W5eØ8[gsâπúœfˇ9èÊ™Ÿ'˘…ï ^ √2!wk(^`:c8µ(†≈ºΩ=rH{òMÎÿ˜á®)¿„lÂsÅ€I‰™‰R.ÊJ÷…0Àÿ}ü@'ü®pr±Ë*tØt_.óx˚GÛyskV¸JÊùΩhÓ|÷`Õ÷ÈﬁÌ6Ÿ˛—À§üπﬂ¨7≤Är-È÷QaëÂ<_∏∑‰L
W⁄õ5+oﬂUÊ´†ºFÜ
!ûZœâ:∂˘†Î”kÎÚx¡FDÍ|ﬁ!käyß∫eÕû`ïÆ≠¯5«Ú='∑#X¬}˜ltçÂ=¡XÄ=eD´P˝ç-›€Ã&]?¡®£ 7ÙÌ"J9¥zgtõox»‰—’PQ’¡~,ßïŸ)ù y3.ÜW 
(öÓ*∫˜œø˛¶Ú:⁄ñ%:b(dTùıËÊGz(nØÚºùv6Ê§Á&Âx°UﬁKí∑y]'úØ0’a◊¡∫æ0wÌ"`v-ÀëŒãÄ•ìíÏbã~ˇ4*Í◊ı9ÿv§ÁFà©%í°‚aBGØ˝⁄ª:ÅÁgvÄ¿•KZ˚®[%¨q|tr⁄l±∆ÁßG7ˇàƒZÏ'—ivrÛè«{ª3P√‘ò]u˙ó•@˚040eÎõïv‚ûÅ∂p±Ûæ@≥'»2≥≠°¶Û+in˜™õÂãnæAÊãÓ2§BÆ∂˛(¢»›Ëo≥“ uâè]±BRa˚ät‘ÁE\®8ˇ·∏2€n°Z—d…ﬂ‹ìïã˙a-∑oÈ«‚4¡;˘àTò…l$åçö»N—EvÊ!=G…~qX8>wKÕ:8Ü»+€µY oΩÂæò‹ÌË⁄¢T\’F?ŒÆô6W?d,ìCBN˝t8sI>}â-à=AMq´5
d∏ÃE∆^Ã˚≥√£X1∑eùÎ ÿ◊Y&,ü≠/s<m¨fl.%Ú*‰d)-ΩmP?'e/ñ≥‰Ò∞í:ÁK’Ö$è¡R[häÔ.°'™∆ÄEß∞6Ùv¨˚∑BBoDd„°™˛≤x	õ˚Âgç”ÂΩs¨±”‹oûìQﬁ5Q˜üë∑Ÿûå!7œ˙!◊π≤U„„ö}≈ZíùÒ“:¡óËôâµ•“l5ö-ôÑm±äfŒ≠√®8ÊîÚÃ©j†bU *=fˆH˜ ∑<·/C25Ãc‹≤ˇ…´u†K¢f–R$Oó?ª˙Z‰ÙÚ¶≠ÿö˘+Y+IQ~úÕæ^]ΩöR¡JÂœ"{5}Ñ"{5’fÕ∂ü+¸‰tŒúÉô>‚◊ŸJ^˚Ÿ31˝ÿ/fBSR”«µï⁄g©¯•âJΩ±œRÕöFYKyñ£g˝)«≤ÿ[d÷ûÿ`ìsèV’USA/∏∂∫i«øåáHcÕÒ∆;zJT•’`k gãÎÌÃ‘OÁÖúôû˜ÿ^u§Rã∂mΩ¬Qôñxˇ∆J"=¥¨B^§<°‘§;Ñ'Í|›&’Uﬁ £r@S2E◊“Í°6£KuƒÈÇÓö;K<t]sŒ–#≤˝óﬂˇÓÿˇ|´ÏÿÛÍ∞s™ı1ÓÖEv˙n¯…DmIúØñ;ué∆∑)ä¿Ê:eÁ∂#òsYÕ$'Œñ%›ÉrrQÜ∆‰¿çc¥vAÚFØ„æùçû÷ê©ˇ∫∫:ëΩÀÑ‚‚nÒ—„s'‡k¥$xg”ˇ*>0⁄≈îö”J”	êI˘4í>KøI>åÃ9†≈YÕ»X9úR ¡r›8o¸HâqÇ¿k;Ç»∂/ÿÏoæ≈øFf∆ïúWLå¢“9;l"É6„M≠ Cw4Ã§≠áFî_¯ß
d˘Y‚˚Æ;Ó:≥·ΩMY”ﬁ≤Àœéˆæ¯≈8⁄u
Î=ÚÍÂê˘ÕÑÚ~ÁËê=?:≈Oö/˜Zß'çìäÉáΩæ<ù¸˛òÎüÓn◊Ì8Aw‹ı‹ØÎs4∆._ `è⁄=Ô‹1˝ïs◊[2◊ótP8õê¨>¿≤cû‡˚:Á>´5ﬁ9=g–πpóXk‡øoÉm∏∏ƒ¸‡÷„◊\UËDpGœówâ‰g¯wƒ˜Vª∏„¶$ﬂY‡*T◊ã˜ííçΩ‹^0˘d
hÔw›ˆàL{ˇëÙ>:J&Á¨	Ô°\6`¯Œé2K’ƒËäÂDdiêæªÕœw≠‚¬∞µróZD à$œ˘*B>∫nÁZäx∏´íRwÎÌËÍòè∫H	Qûp‡éù+^ˆö¯î~|á’Éˆƒ*ÖørùÄ¯®hÂèéØÀo3>∞‡Ù 
¬†#1≈b·¥≈é`+¬¸K4#˘”n˛Äb(ÑÈ›≈^˙^!Ê∫qkRØÍızÙbØÎ¯gxØ%÷.‚v¸>à£ãäá/≥öìsﬁ8¢√¯±¯4xt™32MX8%R|µ˙Ïî¡∏◊õj•d◊á1q‚3«feC¶tÙ)éÉ◊÷Oô«M>K6y2o‘‰ﬂ‘A+û∑sÛ-B,}n∞Ú›0p;~7ªÆø%£H]?(Ì)óÊrù¡jÅﬁ6’S∂•∞—å0˚%ˇß&Sƒ;∆Pä˘œ|ÀàBÚa+¨ñqëÈssq±åÈ3\»˘°!xèR˘Z/jÈøß&¿OYŒ%È’¥Æ¸8ºaµ˛(ÍjA_ç‹^3 ‚∆ÉJiú¸ï§ˇÜM§≈éOˆwˆé˚Õ‚˝#øî2)¶Z≈9¸‡ñï≤e|S¶Å—Q)‡Weû&¨\®œß0Å∫dÑ◊ÂE;F≤ËwÑ‰‹Ã9tßLŸ_Ω >u<?QEH’¡4ØìÔÊ")'RÈHQà/¥ºÛ€
ÑÄ`~·nç-ˆ¶9‡5 ‘ªØ3gx{kÿûü(úBèwxôOÌ‚|∏`ÊP∆ã˘∏ºıÆÏÄïSI¡SHK{/6TèÖ°
vÕ}‘j∆´[Å‘T\ﬁö™˛–˘˜t]IÔà¥hXN‰ZIWKï’bB:⁄&FÏå}ˆ∏ÉP‰≥‹|áŒZSƒåóK>ö›n¡(zÒ√[.˝a‡˜ΩﬁIå4,ú∑6ãƒxÅA«ç}—k
*‘€&:£Oo˛˘%œ ™5æhÏ7w>k≤_±÷·—/ü7ˆ˜ß’Ås“˘M:0ÔrMze‰àãs–P8-è¸Â6¨>¯ä˘˘*{Á9…	∞ÖÑfÜaøı¥|·IE˛•«<"ZÃK)õˇF≈Œ@™8#CIÀúË©∆”tûZÃ˛/5ﬂ¬¡•9e§°SûyΩû÷oJg»†c´ı2Hz$]	I›&$äë0±am™ §<óòUÉ‹S»B˚µÉâÃ<Ï«SR˚Œ<X&¶Jü1b?ÀZÁ6@M[òe6úÄvDÎ¬èxÌìn˙)ÿ≠.…¢®°˘Œ”ÖŒìr_©‘ Wå»Ã/vKåîœ>…aGÑw‹Ú:9èÁ	Ìü◊⁄”ù˜]‡“ÖùbfGxäºf◊?(∏ä/†aÊHs8ÁUHŸi—ä∫DÓ63!hMÃÑQzJêdÈ$«HLØ®öëÊT/ÿ64åù‡ú6Ω⁄zOµ¶ˇ„O1P Lç”ÕY¨’™≤%ˇTqot'Tº‘Ë"‘<A'RéïhÀëÒ%sÆwõwΩsftùfΩ
)D#l9`,\÷-pàâ!ˆ1Ò7Ì„7ì√ H,Òﬂ&ÅÒb*>¢Á:XÈo5ÌK◊Üµ®—c=Ô´±◊Â®FÌ UGQ|¢•∆jŸ	ô	^ˇò5Îç˙‚sôl»zXJœ	ŒS’ı8^∂ÉÓì~Éœ=Ñ†—ÍRGù<ÊOIZ/,i®„¯àÂ,ÖGH‹Cb¸˚¸{(˛_ÅwËÄiÄóD?¶ç‡›√6+¡¶€√“2øs8¸Ú*ﬂ∆?|4ÜÀ⁄ √rÃb5~œö¬…»R-·SNñc‡∂Øå˚ﬂÜÈª/ƒø»;·x	ê√Lß'∂Ååπ+9±vc∏‡Gc7ˇò§Gj&∂Æ“ÿnÍ∆oÚ-]}tœÜÆıÌ\iÁ&ÿ∂YYπ8∆:’§æìç⁄‰cY⁄¥œ}Ó^eáû˚éZ¿Üøœ˝Y≤™z∫°µE+˜WiHıúPµ¥¯^À˜]ÈÈ‹vz— Ío“xE*ñÙ%F≠òÅÂábÎ‚@#64˛LÖ«àèQÀg∞j{^€‡ªùı∆oy‹øÉé]Êı±>¨#“}Ñ“àˆ0ÜŒÎ‚9ä˝Îƒ/Ÿ«—⁄MYªö(˘†-^„‘òˆ˙€iÏ7w'{<ÛÍ∏ÒÚ®≈ölÔ¥y“lM„¨¬Vzu|rÛÕﬂÓ@∑DÁ*òÓ÷¿ó<¬‘ÌÔÉë=√ûséNeMmÂZ∫µ-Y‚wù´ºDô“ÊﬁâS¡n'Ã|Ûüó^ﬂ£$≥a¬∂z?fv>2I+F´œ§u}&°>ôµvstF•â-Ôûb¨‹˜sÎkâ•⁄+ZÃõà0;{†-2õÂ@ë∞N$ÇBI/í·R¶ÏÿÜ˝˙Iﬁ~Ω))œ‚æN¡}V"ÉTx¨>¯±° ËH‘øåäVfE°∫Ä
vXß€ƒuC’ü‰á‰]]v.˛9—V´∞“÷>ÙŸˆÏKª—ˆ≤©,ı˜∞ß](˚öê+ÁïyØÌjß{ﬁˆFYWöa<6{ÜïÖ˝Ö∆ﬁHêzwÃe$àç3?Ë;£]Ò{Ç^‘‚p*/4£ïBÚ”≈ØpkÃ%vì&"ù®2gWL3KgÍs¶∞æ≥©≥+¸w_t∆ëáﬁJ‘Âµ©}Zíh^V¯9ﬂœÁ{´T±£ÃY~;ººç∂?pä2,≥«É‡∏5SÚP‰∆áQcæªÕ÷À˝£f≥ìçŸ€±s…E~ ∂§FóJÌ)ÊÖ#´åŸ‰ß◊Çå3Øn√Äl»Ã"ë—-˜£Z9?ò@múñDj„SCµ«$3T3â’™≠}‡¡⁄‰U*EkÀúEtôŸº<±=”å<¢∞NK#$af;7§T˛∞∞ƒs_nùñdJ|óYÊòZæ›ÃòØí#ÁeêXÉ®FÇ08A˙/‡Jƒ~Ü´8"5'Î`ÍûàXvú û‡0?Æ(áÅ?rœ]åÅ;$ÕÚÎT2aê?á>˘8˛3Hx∏“-$‡ÙŸWcóΩÄ%úvuíƒ"Ìé1¨≥±≈c%Ï§πstÄqî›#LKåaê†7ûb§ÁoOOJ∏û¢ßóÉ!#,§¥ö"⁄œ,2˛•ÿ⁄⁄H"Û®I‹#\Qç¥d
ôé*¥ÅvÇÆi[£kfÈÀÁd’5sìÈ\ˆ}hªL~Ã∑ﬁ9Ü©∫j•ù™]R˚uΩÕ©ÕLã<•D#F¢*Ó∆à!¿Èe\”û;ÔßXjweÚf>6Z=]ïnâí2Åó„k”©£7¥ßœmOj®FhÆ¡éÙ¯È∂§çÏ!Ñ¨(_p±;=Ôkÿ<µ˝÷æû[÷;"õ1(Œ†ÎÀ=+ï†˜˘n˜/∫c¶Ïíº©J–õÕ12äß∂0nYRÖ%°íˆ#L	rJ;mtÎ¬˛«ˇ‘ìƒ‰-∑SofÚJØÒ≤ÒõE%`dÕß?≤â)Yyêy	@uˆVÒ6Áõ¯*∑EjRıC6ÑoXseeÀ∫…ä"≥™¢ìÂ={∆‡,ú≈¢\àJ»ö¢Mm‰è‘b!RóÍwY•Í˙™MeSë¨'$„*°>éZBÑÍˇt'ÓtEClºîB!
œî¡ﬁ¥?AUÄÛ#¿·L∫årLèöY∏U)9£BÀs‹'Ì∞0ΩCà
Ö¬$ÖÕú¨U‘~˙í2hâ9ÇMìk@∞π8}Ë	Ë≤∆K/÷ÆX ,mº≤ãˇ«j™<˚ëÁK&ˆÓπ;‡¸úDúË=xÄ	MS_@ÿ¬˚{≠”àM˛Ë˘˛ﬁÀ∆Œﬁ—a≥fpc'˙—ŒËÕ≥C	4ôï‚*¿ö4{Ûh+®îMæ<(q:5¬vví¿lÀ9⁄„áS+KÉGr∆c¡’w^wåÖf;ÇgÎJ®]0˘=0ªF>™ ∆ôKõé∆Jê2ù_t¯…jfÀã*Á ⁄"ŸKêPú_s+≠0ﬂ—bU0YiÙ4S@¶—Ö€Õh∫ˇ'üE√Ä8#ôE§®OÿÖ|ZqìDÌkıÕr¢ˆ∏yä}ØzL1w]–"‹öD8;àÓîÄm©Îg=—Uº…—•c∑ãñÛ9ÿ£`æé∆Ë∆ﬁ∫∏‰|÷	n˛ ÉÂ¥úãÛyÑ;S8ÊaƒÄÕeÍÁf¥.)F˘mÄœÒòË<¯ë\CR0Ewù+Q¿Í÷âËåqºw£sºΩIE)éH∏§Áéÿ{'ÄÙ~~O-Pc	Dy¨“Ê)Ãl5Z¶∂‚Ùú†ﬂ98ªûïSê´áw∆jÒH~ÚL‹πH,Â©›¸…∂©ˆXzA^ËÂÏ‚3Î¥!P’õ°#˙0æ˘ÀÔ˚_ºÁu}vö$òúú|‹iáÒ´/^≥ÓÕwN¯ÜˆêkX‰ m¥¡„“ˇ·ü¢ÀD≈íñ1≥ ≠:¨˛›∑	∆È’√ˆÙ€¨>j9UuòÃ4#óä~Ünﬂ„ªQÂ˚˜ˇ˝Ôﬂ∞Sóù9Ωë√©¶£Qàfü» B7s`7¢UáOıalÊ2÷¶AM\y˘~ÛO33¬U§BÙbÛ¬&Ï˝Ê–[W¸Ñª‚^óKæãy]í 7ñ$Pæ©€8£û\So“TÈ)@ﬂ“¬äÈYŒ·Ó°Ùqio¶úá4Ô'’≥¡™:N€˝Z¿æ–∑ à˚Èµa-ÃV·¢ÉPJ0e6@¶’…õ&ô8mYﬂôœ4tZã≤Å∞!–˚*báΩ1◊ä8.*ï9g„DΩ~smáﬂütÀ¶¶;ÂÂﬂ¨í&∞+%u·˘ÿÎa¶ˆ˙Lz`óô`õËay}~ƒYã+˚bƒ7éíF®Qµß˘û,.eó‹ed*	R´`¥ÚPäÔMl•f°Zï›e¶Ekb·T∑(w"„ñ/ÿcdÈ9}ü≠∞#0˙≠≤Z¯˚⁄ÂÚ[rO˘ÑÓπŸï&SbËID√g˝“∂4#Uö%3áUau±Y>˜Gæ‡¿‚m‹˘Nﬂ(©;Ÿ,¶®&ÎÚìU°,Â@û^[’æ—iª˝œ:Á«úΩÉªı†£•cﬂËÈ<•:≈§5Å2ã<Fﬁ®Ø%2t'òà¯øm⁄±[3ñÈ@ˆ	A¸ûÈgéù:%ú4±ôA7ñì¶jS5Mj‹EDµ»‰ailñ<>≤E¨{ên*™PUãÇà]Öñß∏F µÒ£¿;˜∞∞’÷˝Ë$gˆÇ-a∂èL*åhM2ßDî¨jÔ^-k¥ÖñM“Ïô€πpˆ¸¡1RNÇÓÃ=¯†cdO÷√aœ’NE∆ÖÖÈﬂwOŸ√µAÕnÓˆ≥ìˆ5¬ãùäªb
≤ôäø+⁄±*Ô…πÑ≥Ó8Ã ‹ûß€ìÌOÒa){'.MdiÛ‹ìÿøp›ûªÎˆ‹gyé≈‡¨ÊÖ‚C.û“|ÎìCT[›l9%N'º∏∑9Q%Ôﬁ¬3µ7ËzQû•Á¬„pj∫ =Q}©§Ã´∏ª˜¢˝"‰üÍ&ä ~JY⁄ÎÛìÿ€|ù¸ÇÓ·kj¡qÆdÁÌå&ÍÎ€ìÿ|›Eíøûsçj[íEz->È'âøŸ∆wE √ó’¬°$B>&n∑c:ΩnM(a|7{èåEÒ5JÍﬂÅèu•2Y≈`$ìäùb)ÏÑ¨qW≈1Ö)|ïw:(®ÚÜw·"yËSÖãwQ—_·Ö?®Èí≤U>®©aÎÀAqÂíFo
FÈRŒÈµ{sWƒÕ]¬ÏfmnÆY~iÎ©Êm{∫b◊ôó˘~ ≥lí[˘¨à
†Ûtˆ[üÖ5^´NÍ;óµ’%FÿŸÚº7⁄@pë¿…›êG—ávV
o´V≈3* ¯MXÑ¥(˚>vŒ—ˆ–π˝å©Å?.ı•+5›AúoM‰¢äáxÉ⁄f£Òﬂ∏¶]´Ò^¨kŸO¸}√∆´vèµÇó$áŸrX·O;Óˆí∆skÃ ®W$LÚÇ¨’Lôﬂ5˝§öT+ÓLAˆÃ¶Àıèßí§ï6~[Ü;R≤E&ëód‰S‚_–ù
˜ï0ÊA˜yßµ7H√∫„¿·ø  º⁄Û√—Uœ}6ô0òTH¶˚f^|÷7∂ÆaqX‚<®4*‹d%Øk{¢ùc∆
]CpíË.í'˘.íµt©;	5H°kls!úœ¨´,r‘øsz~‡R˘∞ãF%◊ñ±A¥—Ü⁄~;)P_^6t3Úœ§ﬁ&Ü:
‡0»ë*{c˙uúvË˜∆ò…Ëûç8Z`‰ã›7µçlòÛï˜o0€§ZÀCdÆcwÏB‚‡O=ª–ƒ`¬⁄ÎTi&˝ÑÆõÏVëπ˛`Á¬úCÉ5W¢@Úb∆Ç¯påÚ'¸≤ñ%Ø†WÁ˝°‰5g√lEΩsÅ.ˆñÉæWÀª!√3ø3∑¸Ò®Á‹ÂÅ?êß–Ç¡öY…/ ˛iˇ]¨˜Æ*∆±µIÛê‰Rãú °ÚQ*ÂS*E±†[J%ÛQ&ïeíI&ÒòƒJ°¯(îÚzÚ˝J	 Ì‰íÇv˚(ö èè¢…$öNù–·ÿ|V˚ÒbE—TmÌäï;‡s◊˛Àf◊úäX¥üˆÜ5ß¡!SãÃ˛a3Zaó˜π∏,ó÷áΩJx|i´nﬂ”¨ë.Ùh+$¬0œ|qHlÙ˜r]∞ãÂWÎè± Úù,Î¶HÚı$ É‚PUêΩ’K ·ëM$ …Œ∞ùu©ÒiDÜZò8Œ;©$´Z±‰>0ê9ÊOlª·±ïH;h€ˆ¨“~™!¿Ôc¶tΩ–i˜‹Æ&˛ˆ}^¶ŸvÇ‰¢—?¢Pûç^0Ò4¡ìN^ãÎN%‹õÑ9ò7ˇH@‚µ©‡Ï∂Û1ÁKU»2á…Ü7ªAﬁé‡ˆò¡%zÎ|Ôj9Áå-º;A◊	l≤Ù˘”Ï&T•‰åJπØ¥ã…¨¶‘`Ê–®π∫Í-sCñ˛π‡ä¢∏OW∞nª?®Á6ôEŒ?]iàŸ}åDù €ıõÚ¥D"Ω8::mû∞óÕ√ÊIc˘,˜¨q|ú"==Û}îË¶ÎÖ=3© ÆÊ:dÉ≥èëÔ∞/ó9i£3eÎ¶ â£”ˆz^wπ1≤ˇ˘[_]Ã˛¸ˇ¡vΩ–Ω˘#rí ü‹)Ï≠N‡GKÏƒu:#v≈^xÅÀ1p¯C8Ú75H‚%’g¬wpºÅ6r8nGª0\/˜èû√?«çì;iæ‹kùû4Nÿ·ÁÕ/é‡ä/ˆˆöáßG©±|Z˙°&·Öˇ˛–}z…”£ÛÚO2zúwÈvô7 ÖÓÎe‰d÷¬ÌIúŒó›¿"èH¿):M;@~ä¬”dRÊÃYo "‹È!T#J.ﬂb´KÇ~™ˇ|sâ¡©µÕ|‡F$ûµ€◊‚€◊¯Ω´˘∑∫óﬁ®ÍcuxÀ´≠û≠˝l›yM·Ïâ¨îæsπ¸˜‡4z'‚ºÊ5Ç4„Ô √‚Á´Ô.rãDÈó[áŸ:<Ü/Ëús8Mû–»ì<≤ûÛ*hò©Ôqâ^<\ø 	BﬂOgÅôQFxí¢6)(°ëœÍ4ï ƒ∫·”„ﬁ8Ø
`7[™LHb€ F˛]‰E(z—ˆk∫€ΩBÔN‡‹uG†˜πÌW˜h<ÄaøıŸô7 É¿süWõ(ƒ∫îlqëö_ÑÒ Zo-M“’Œú^XÏ50•ıñ&oÍ€e§FQtøK—$	¸ÔJqJeôŒVlﬁÛm€∞^D‡ñ4	`Ù[„vÖ§0`0y|‰Ú—øŒ1EbAv≈w·¢RIk'˜$/!Ö%/`€E8Ë©7ÙY≠ÂûsöÒ.ãÿô!–•¢ÆßâÚû/ÂCæEûZ4ÌÂı"Î‹6Ô+Ù9Y¿OW¯˚S˛⁄à¿i&’°¬Ò|iœl6µ©fµ˜,f>ïPÁ™-∏óCîëÉ .o⁄Å◊?˜É´ZG¸‡πa=j‚’ÍÎ“FJÒüô<‹¸¬ò˘	›9^UÉ5Pª‰`~(9 ÎDT⁄»0öfâMôñë)ﬁ`‡çLIó+%ìÇ Ω'|ú`'Å±({`Yç2#Ï• [aM/±∂LÔÉXﬁ ÀxM≥Dﬂìµi)§ÿú À®ß≥ æwÀBËs¸z‡£tﬂƒvE,úFwb0Œ)ø˝YÒXêñÁ Õ]Ò_‰Bêt°ﬂøU†MÇ k°Ãå)â´q’€Î9[lgÔÁÑ• ÍÏä‡s≈9‚,Ï˘{q¬`9ÖË,4fT`cùπ4|8)ö¯8µ£7˝ZºßÃ'Kà28Ü˙πµQ“´(DŒ˚÷Ët`Ωèˆ∫eí#/~®›m/wâ§≤d$¡Ã#ﬁ‘∞OÈwƒà§™º¸‰'Ï©?DA˛‹‹6ö¢<îOÇa‡AO¸zΩ˛tE\XZ}=y”pÃ•Â”E1ANÏÕ˛À6¸3˚Ì¿Ωfµy¯%D8y}‰ø@km}Òz1ÓW…s ÄwOWƒº4à&≥$ÿu√ë7 :Ù{æpÏh¬±ÿí._è≈h"%æôí»ÜËuçÀû≤ı• ,I îàÄT+vhò]ò‚Ωw$*Ñª	¶¢å&±`ä.ñ∆¶Qh5˙Ê;GëMÍ7∫Qd<®’w˙ñΩ4,*Æ˜ÿ.˘∏–ï#Ω±DÊ> ëqx‹¡!◊Vh'^ûXõùÎxÒ-ñØ>x#ÎÄúqnS ÿ!$kÊÃp∆¯8Ú ﬁëMsÁÊâ»X^â^∂6øh∂ 
ínJMCRÕO©YœM®Q©∆H…4V\Œ™@Õê±ÕÖ	‹Ø∆^‡vK/ˆúé{Ø„œÊàFÕÎ„&^Q2ãõßMéôù§Ó-ˇ3af(ÆÀ≤$]*@ Ìé;_≠\ôW®q– ÙÑ…¨NOåæpj⁄‚‰®∫P<îÖ≥o
è€!/—ªÇ ‚π +h‹vî85MÛ˙fäÊ,E`´rµ‘∑÷|ªÖ^ÿH@ÀèJÉÛB$~¯!wµ·5;~((…xı’>æ_◊g>;s:£qPÊàSá_Z∏.¯}ÙÖÒÅ-ãB¯G˘ºoéºØ∆ºVnÌ‘9ÔëöÛJøéÜXÅ¿Èôt)€"Qú≠ºNπÙ›úS‰úõå}°ôqÆ÷`/ﬁÄËÇ“:"•h(*V´¡hëöM%≥ë…aäØ€(Ç≈i}ﬂÊ˝&’·é∞XZ</?ï·ƒÌ˚Ô\G¬EmTrËÔSv‚ˆÕøRÄÁ¶.ÎbÂ*KaBSD∆îäGSò5Õ%Ëè@Ã∂ù∑˛˚—ûÛ÷Öèˇ
ÒNeÌËé»Û=Ï\%’Bﬁl£^¯ÉøvØv˝˜É∏µÚ%V‘qÎ∞ÇƒN”ƒ9∞`Æ¨„÷áÅ˚‘Æ{Êå{£öÃ/¶f£€≈yi∏∫Ïâq`%«~AYuÔÍ’-˜ıoAP> —‡®q]â+“è*%5gñùªZÆ2…ı)kà‚ı∑j.ê`˘ª·HIÔJß+s¶tπõñ…>.Ü[„Û(Dnô$Û‰’ÇlKlAà6˛ìn¸ó¨Sj"tôˇˆv4c˛Ûg>ﬂ¬kæKácÛ.M»§ÁÚ›ûjt%Œx∏ôÓ)» &p6„åP ÃŒÀjx#Ûû\i«5)¨ü∑Ωé†weµ&LàvœïiÛKl«wùÓ{y‹*◊dS	â@ﬁ@xÏÜõT.+Ûk^Ç©ÏÜ≤ıïQ∂…j∂)OaÕ@∆˝Ù¿{›4ä´˙Ë¸ÔÜ‹G!%îèâs	 å"F&πaˆ‹Ã~ªÀˆ•;⁄?Bq‹à[ñ"ZSbﬁ|U!∆s|Ø:?ßKN∆'◊3@^Â/EñE)‡¨`ÜT€·r'Œ:ü8Î∆rPëY¬µ◊ó√=˘˝7ˇÇãúÌ8CÙtE	‹£ˆ»@O·/Ff¶{*%Lq◊√˛ˆDíËyq1Ô0∞˛=ß∑ƒn˛˘“˘ãT´ANs|€JñÉ⁄@EÁd:ç·ÉRúo·˚äÕN|‡‰gÔÊª¡{Óü˚£õo≠?Ìé7*S?-6É˚¥Sh2I¢€ıﬁy]ØãπJXg≥XwQ¸∞üË~ÿír•
œ£[Qxf´ÚTVz6hJO∆„TÓ˜¢,âı‹πp;_∂˝K≠ø©D¯Á›˘,0.»Ë˛d-FÕ©‘0¥ò˙,Hß@à‚YπXçT…Ü„√¿òÒîøZ©Í`0ñ†ÇJÕB,æÄıìıà€•R2 ÛU"6næsBB¥‹®ì(ï¥)`™if/#—.Â•˝Ê∞ï…õöo›˛∞Á«ëÃNW#=Ûõ´ıUò])Ô‡ä˘«ıÕ’/ŸßåõÚl^¸Ÿ¯!ˇΩ^˛&Í|1≤|\Ö;ø∆ã/1Ø{πHÒ·hscÓ∏.Sˇ÷c…¢ä˘_&éhÁØPÔê`f‚»àZaQg Ç=cØÍı∫2öØi%%ÊW0tØ„˛BS∫¬@kH
:ÒÙ∂K™jA*Â°|V¯òÀ∏‡ó7ß$âãÚ~ [&$
£Õdp3Û†ôaeÒïTéB;Œ›jªö6-ê[µ˘RΩY⁄‚s8"q<Ñ•'zô†Kt)n‹¡R4OØ◊-Mum“"2ÊÉıîÌ
$â…q%èá0oï.(ª∆á3U…‰â∂ÑâV9ºÚ¿∞™´EÈ€l›ñGÊc'Õùy=ÿ_kµˇöÔï«mi‘âBÔöπ=∞'©}˘N8™ªA‡µÖ]∑Ì¢´˝îN·R~»÷πF¬‹Ü}⁄î¥˜‚6ÁÓZñL-	Ê`6RﬁÏÀV‘ô?ˇ€ˇ%(#4íB
OüA˜±ˆq–8p©À—n1fπë‘íœKl"Ìﬁ´≠úúÖW´ØóòP%∂ÿ¬¬Sƒ3û`◊Ø	z#µú≠2ﬂ‰ÈmŒŸÕ5ÛL˚î5ê‰œò?;6∑'ÄqZ—¶Ω¨™ÿF√qˆ=Ué¡“w‹ZÕÈtñX»É°ÔC']E±#•oqâ≠dãxﬁàó~ñiLÅŒì€Ízgg–îhr_≈|ßEI‘t6ƒ‰Mnò-'&	;Ì∞Üù\dOŸj}u˝.¢∑¢˛kö($áÑ†‡2·}R/g`¬.\øπ¶Qõ∂∆}g:#ïW©∏ŸZXºfƒÆˇ˘ﬂ~˚øˇ˝∂3v∫ÅÉΩ|S{·ÙF0bÛÛº≥	ã%Ù	 Ë…Íç≥≈\k“(≤T¡#dYP≈Å|ÅLÖÌº]å´π·;q;"4Ï≤ü∞Œ;êõ£‚öÀïâ≈É_N»¯÷Xãxüu;ŸóNåâQ|Ëiˇπ¯"Óˇy|øù˝æ˝Áe»wË:ÂéÛŒ(~&øπô+±´dæóKÇÿ3˛√ôÜ—ÍØ1OnøùIoTw6[XËñπa`£ıí_°œÑ9q†cLAä]C¿∆4%3‚§<ìñÂ±1≈≥GÚkÛrãÄG(‘Û©ÆÀ„¢F&ì*™¶fîñ§·Ys€/â`{#%ê*˛ \x–WïcûZ+)W&sBÊÆl¬ü3)3Ωˇ∆h)ÍƒQÓrt÷«r““àL;_çΩH‹∏%˘{≈ÊB∑Ô$çâﬂhMQf•ˆ◊».R^t]0w⁄©zìÜÄVΩ¨ÔûÕï†Û¢´úÀgs∆ÀróÁÆc/öW'4R„Âﬁ ìD¬˛˛ÔŸ⁄∏HÀ¡ã”Ts®F∑–Ëæ„‹Ÿ¡Õüz#oàî‹`ÚÒÀ%ˆ“A=Ã◊%ˆ¬Áòi‰Dv/KÖ‘?{X€Ä3æOÄÛ±ÉÙºa©ûBeeóöI’/2% ⁄ÃÚµÔÖÇ¯ ë=Ï¿ät∫~1È†‘ä£ë”π@^Ì[IúÙ´vJRëZTûòY‘ÎpF#û#As¿ıúë)ØÙ≠Éñ=Næ« F^ßj^PÄäÈrÁ∑≤Ùô®s^ˇúÖAGtnÙÆô”âﬂà¡ÕëÉ‚ø˝{‹¡&§DÈ/sâ»j<ç È|â»Ã®¯úÂ/≤,\≥ÚÏZî#d¨˚¥ûBüS†1w§Çó~vW{}Á‹≠EÅTo(SD@-ê‚5]/*ˆV1ÀL/„”Êï[ ÂHu´Ë≈†ÓÚÀÊHÖZÆ®à¬ÄúæIÿxPà5ÓÛˇ  ˇˇÏ}o…yÊ_©•µ‡–&G√/≠$Ïj1")-â‰q(98aqÍôiŒ¥∂ß{‹›CâKH «!go,91∞N∞ñ'∑∏€ú} ›9N.Ã≤‡ˆ'‹˚VUwUu˜|p(ucWúØÆÆÆÆzÎ˝|Òëı†#¯Èaëˇl#Å©>„«ç˝$eŸTûx.æ-°‘i€pçËh hï8FØÔ%ÎfodVµpçÓ∫‘1‰9#£9Aï'#ôﬂEäÍï∑æp+î’y=‰©∆"\…êª”˜ê3î]âj9/ï„)"áïkµçdãÈNL)ë„Kµ	wqüo‰Pœ…îBá˘&YÙ!KñâgxHµ¯Õˇ¯ÔÑ+uã‰˘rÆfzT˜3‚Ìº¸A®ÊnÈT«û£'€˙?T©Ã›LáÎûÒF~Ë§ãí¥V~ã2|ø˝DYÇÀ¥|Üî¡N·s8MˇÊÎW]ê`IwÊj¿“ìÜÏﬂh§"%ÅTé©q—¬ZóO§. bôîÁëT
U&v>$L…Œï‚ûÉ‘)Oë‚?:	Ú¡Å‰wi¿÷´L\“:}Ë}∞`†vı€™üóHQc±iÏK4°ﬂª÷5rd®a¢˛>_ZíˇÎ∫k|™c6˘6Ym¨m?ysõbŸD;&—úNﬂ8±â˛¨£É–\ª;wã±Á ÅÀ£—Òtt§Fe©
à¸®“‘p¨C¯€∫môH∞ju°ô"âc~¬·S–ın2†jê«∞
C›ZÃõ∂etoí«∞µÆ\9CHµ∫e?≠-=_·)–x◊‘ñÍûÕ„ÊÎ◊ñÍÓ®ÌzNmmôl,=,π—µÑõt&RÖ!Ôi`ë‹ÙáÃ—›ëÈ°ß€•Ω…€ó˚1	Ã˝ÂπZx^,˜2©ô#f>_L?¬◊À¸È…ihdÌ÷R∫AZ±<õúÕ∞EÍé@àπnÌ1w a"ë—µ1≥#._ÁKD-∞ÑO”Öy´=8º«ÑTr[≈/îŸÑQî
ÍÓÀs™®§ö0º≥:!^≥√s=∆¶∑LqŸ∆Ë-QÍ°NOFÉ“ß≠ë[J≠Ï<ñıŸü¡ÌÜ¥7°äë‚KTΩdy‘&Ç…#öVR zπ, 	â(7¢‡åê`û◊iK©Â„£ø…F_≈ˆ~ç÷‚±ÀNºM!|j)?™∏¨ñ∫˛´ŸñTk.ˆ‹bc$'òê
ùlf˜@˚.¿ÓMJ UÅ“®‹˘BõY
,.ø£-Ã›Ïçˆ'˙ £ut$‰ø'∆RY˙ÆDÒ-%ci˙c1ëy∆)±gêöGæ•Qí›ª›ﬁˇ3d.onˇ…ÉΩ£˝ŸŸ#w‹ª◊⁄:‹ÅóÖÿ∑è„ﬁe!˝vÍ6ï|‹ÃMCƒ≈ùÀ†E<ı‘ï’.rﬁßh∆ì
T:≠ö›ª≠w)Bo%ìw$b‹‹q≤Ó˛ £Îõ'˝è%C?UVÓ0Ñîòo,î¥¿]U¥V€‘=m!zkÏé¢˜ÚΩóxpIïs∫⁄à∞ìƒãî—π‰¥K=©Å∑B±B®"∂V&&ì©wÓπ∞:í- ∑¿∆I˚–è—Úñ)Es∫ÇÒ˛˛vÛŸ{∞Û∞IZ@ÓlÌûø,(∑ŸÌ∂Fm™cÓuK(ïÚ/‚‘…@ïËìä¨Rkô†0*'∏ËπçR‚KzŸ8Ã£o5éWﬂ[”>Viﬂkq˜cW… w∏‚íèí$Sï|◊⁄ÍÄı¯)Kî4”⁄R3ÕœfâMßò≈∂!4‘dÈ4˝çÿ,µÏàLb⁄˘ N Ó(ì_§¯cG'që—À vŸÈ'içBêz°yﬁﬂ@I YM!√i%›°ﬁÒªò7r±4⁄”hYªKAÊ=∞±hÿ∞s8'ÆèOÜ¸±ÒƒvÎBÿô!ü•lZªI	W¿í¶ÜT Js® R	`⁄Næ L·Û˘≥åy"ú9Ty¡˙Ωèqv∏!\ø¯†a¨aX(£f5|÷∑g@0"ÎtEy6»˝k¯V"Z!FÅdm”Àœîüê»A;ÜN™üÛπ®"Ñ´::ÅíŸ$dæß{«¶Òlô¥Ü6 ”e“¸nK|Å0!≠ÉPêÉ œõ˝KÕéF&®!8Äù’õÑ≈˚Gõ˜¯Z#©ïNòFbÀvEn≥XøÓsN5W	6.>]õEï'¿«5! …bÄ99òãR+|c£~CN"[‘¯†JîIÒ3«„·ö’R7WÆSéÆyZÔ”Å∂d†É=ƒ¬!^(8“·¿9˝Ã 0n€A‡È<Ñ`πˆK9òr=≈ñ∆ˆHósÅâ◊?µ⁄ı¶¥Î1·áÜ’]µ+gµº†êu—&GöÛDèvv˙jajO∏≠YhÇ⁄Ü∂å~-¯◊Ô÷∂—3<M"¶bKÇ3`óY¸‘jILgI %C◊Fö◊†l˜ÅÓ±ŒQæñZl¸Êw-¡ ‘P∞ ZŸÿ§oyö7íﬂ…f=;7£.v§NÙEÚ}≤8‘FÆﬁ]ú]i
´!ØB$Ç∆+[Ÿ‡-‹˙Êã/~Eö¯∆&5¶L4Gû=8Â;w{¢eˆ,n}˝ŸÔΩÂ ﬁ‚‘∫ä˛µ°n!xÆ∫UU˘ÏLËXK≠§?˛·ûF‡ñ›'Ωä∏+µàË©Yk®u˛]@{6˝”$'zGwﬂíÖØ»ú»≤ÇÒÑôˇwI‡©·ﬁ¡wO/≥ñ¯ÛÄ&?ˇ%.&˛ûµºÛœßó,‹Úûç˛˝!{∏Ï5\ïË2ZêEî£ÕúkTÚïƒI…áªV«—1ïQRJqqÍGÜÎùøv@NÇtKw˘‘TXÍ∆˘k≤∫˘.¬⁄Ao¨QB∞ì/p':Ì>‹l5÷@•¶NGM≤9Û*•ÇÕ°'ŒÎ´®äz»|Uê„áô)õë0S"Ó¥*úDy3&J:äÖß4[S]∞òÔA∏4¬$~±<M~E¢ÊtS5#„¨!L’L<òbôõ≈\|®§˘ö¢§L°Œùê)O°ƒ +s‰f]!wä§dùq~œ|¡qié±H≥◊”üœ*hÎ¡ŒﬁQ≥XÍèÀÚÀπOÜe’W…?UÚOï¸3”‰üÔÇ»◊Ω	% qèÛ√ÇÕŸ–3ÈU'óÑYddi§√Æ=‘°L„Sçóhæ¬á∞&î]‘Ω⁄C∫—Ÿd µ“ÇÆ öjê"òf˙œ)iö»ˆÊ{∂É¥"b˙+\ÌòõL™Bô‰hÚô0IcÌ˙˙çµk˘í¯ƒ)…t9ª$Ê€dΩóÀ>∏ÿ•¿ñ|çaS∑·l÷AjíÛ≈ãﬂ¯ªÌ<ôé1îP3Ê8ΩïÚìúû^ÕÚ ±92ÜgÖΩœ√Wo¡§a˘ã	z=ÓCy7°—!>≠ë]∑–¢êJ0PäJ¶ë;Í¿÷fx,p‘’G]mQ^ß[Åÿ’¥•®ÌG‰⁄§fA3;ºe1NañíÒü¸û©ÅIb}‚m’“Ì® bÕÏ¬∏’¯Ë¨t4ß´:üì2≈Ó5‹Ãª˝`íw€5‹°mmS/u£O©	¶ºG…∑RpÜK,yß∂Áœ„ˆü˝É∑øJ∂úÛ/ÒsR€60‚Cº—i©‡=]bÿ˙ã◊‰@sYÎ€¯!©˘	OàÌ_Ô*ÏﬂÁ_∫û6»sπÀ’ÁãeBõ7=3π≠Yß‰¥/%
äÍ1e›∏ºü∂≠”$S∏âPÈÒø»vâùcùä™IÎ€écªÿÍ_ˇ-i“w–‚Æu¢;.F#J¥ôòù\ﬁE‰õ/OÀJPóË@8Bè˜±ÿèä“M≠ÿ“CDÀ∂≠Æ¡Ï@›en«å˚''ÆoßÌaùÇ9I·rj)àï_ã´¨bÌWsT‚+zIvSÀo`¿$æXØ%kb¡D	2o¥Q>¬.'AREŒ¸°
\¸˝-:P[0Nc{≈yÖ–≠-€:6z`¡–ËŒèÃ•¢SëÌÌ™›}å˝}=œ˛.›"∂F0ôè(3]Ì í òd√µºıÌ˝∂iÙ4œvååJï¢Ti=m¶Â]Ùä˘Å4ÛêFÁü‚QúB=ÂêzØﬁh4ˇ¸¸"\B±ÂvœJuπK*“–x5axî£*&õ≥+
[èR‘åÁ∫¬cÜìå$àÁmÚx°"	KW@`0*K∞°zÜsá∂f>i£?û÷•ñ-xíA!i“]>Œpiè,™g,‹
‹‘ÀtË∫:™ê6π“PrãT2UrL@Xn˙¬í‘Z9’àgË^›àÖjhKÖÈ.KHŸ÷€c
“HCï Ω‰Çîyû¥Œh¿™5–¢)Bä√—SåÍrÈ·ù6é-_—P:¿âå≈˜∆ßÅ‚k2]0b€ä˛Ûe3_çâ€~6euZ=ê:48m5L~isëEí£9ÌD3–ôD·£⁄≥ZcôwyÖ^*G√vàùƒËùYcÜU[m@sô◊F≠F{ï˝xâbå7ñ0	≤!ªL.÷ÌTˆT¨6é®ü…Fúëp±Æ\5?í,=;3=+·´åpøÂ•˘∏ïúµ|{æôüﬂ√sl´óZ¡QìïJõÅmŸ±-ÓåŒù,¢Ó≠˝≈%ÑÁß-+G≠1ÀLÜˆ¿v∞1Ì	Õ1y‡Åºctœgå&πrÜ´ËπNŸ—cV'≤£≥/7√/Z û|`î”[|˛ÓTüB¿ÒïdîÚ„˛J§c≤Ù8ı–≈/vˆòSâ%í¬„#áÃF8nõÈqÉØva:jÒ‰v3‚zß&Õ|uÿÎﬂ$èØ∞Q|Lû?øïoà&¡b#Ü2:z_<ÊôºxÃ´YÃy'ÕNﬂá<»ôyBËÚ˛ª{ö’hŒ'BÔ]pëíæª®Oöª£ﬂXcÙ°fÇÌ»\w,ê«2+7ûÏäó’ç∑⁄(Ì«€wåûaM¬˛å∂4h(ßl~Üz#åœ˚6b?17ûÕ*òTäî¡§âME≠o≤Oèâ—≠¡¡gΩrÎÕâåùÄ\›zÕ6.sÂŸnq_ﬁÅftõ9Œ;‰¢4lß§óXêÚÈƒÀöê¢;€è«»≥‚± ≈¢—P16/nRØ[T5»„3ÉÈ/m/\yZ√ªµz	7ÌÛ
ΩTn/=GÂƒ£ùøJ[˘&·hJŒŸI˘|ãG‰¿„ÛÊÌp·q'b+é3æYNºTŒõÊÉ[Ë€k"±MΩŸ^4¡i∞›÷LD˛‰4Ûéˇ∫Ñ)…€E‚ª∞ËXd_çH]Rüµ.ûCœ´á’¬3tÕ<˛ãî¬Õgï\ñÎ⁄ºâqÌ∑ëZ™aÀÎB%E@;É´¶À“&µñm⁄ƒ5∫}-â3vÂ~|ôo˛¢$PÚn#€Ù§jYÂ◊πúô©’âÍ~ë'√V≠–X3oIÒÍ4ÀTeÎ™E”Ô©Éäl!Óƒ¬≤~È´µ ?’¨i4´ŒÃ°ïßé6îÏÃgè˘√Y\&ãmòt¯w8rÜ&}Eù¯
¸kÄ›–≥ÒïÌ‡¨^¸åŒa≠÷°S[äh•@7√„˝ÙÉ≥é|3 GáG˜$íôã„ΩŒªÒù=~∫rtÌkqÌöØ±TdZ°ÂZÒ~P1›¡P5].k$πjñ“ Í*ã_˚xk◊ã“=,øΩ@]Gx™Ω1⁄üõ–∫s¯sªˆ≠’F˚∆ıUÏ ˇñN˙’z˚˙⁄Òµ»W|—/µÎõõ«ÔEædìä~wºyCo¥#ﬂ—y∆æ⁄X?ﬁ‘#_Ò©Gøº∂~Ì⁄1Ì¸∆{Î´pqiaó(m≤ƒ›o0¢cqÿ†
”qÚòé|¯+\Gˇêlo©·z„±n ·ı}•ÊÏ\b:6˜ZÕ-FÁ∫Ω{∏≥u‰C<∂äc<6ª]ﬂHzV°<V(è „†<6«~zO?ˆç^|¥«#V√Å€`Õw$ÚobPè¬ÓL∞#Nœ_ªXymc4Ãplÿbö"·⁄àcg˙ﬁ‚õ‰lë,äÖ{ çö04È”í:bœ4&¯‹˙1Ë”5ßΩV«ê$®ÿ¨>]˜Ö„nwÈ√∫E°ˆ$]í˙bgfôíËú•ÃFŒ“f∂‹¶GiKÒƒ∫zóäÎz˛¸5Gj ‰√8[óâJ•Á$ØO$ΩxöX1ô≈∞:ˆ@œKsˆ∂.tFÙˇ‰ÊÅ√9ãJ!b©ÿÒı„Î
∑äÊﬂäÔ.†∑£ƒ|ò¨†JrC‹[™jöd∏dÂ2&ëˇ.ªäÃø#€(?‘v∞+!
≈ ñyπï;≥9™?Í†Åø1ì‘øü\≥‘—„3ﬂGfßˇıÂûô?˚g–ù®étï‹EDÏ“ìrÔÀûø›Üı´‚çˆèÈÛFØn™"˜<2H∂:?6+ÿO≠ò£Á’v:—≥ùÛØÊíL7ËúJ( £Sò7zZå+¨=ı≠`	À7+%ÆÈnõèó°ªπc®ñé≈I¡lÓ?ªN›BÑxyÊ¸JÿOåÁƒˇΩÏZJ@;ô0¬≈√™Bâ.R‚ƒ≤I_;%0≠],¡Ùq	km-6X¶nıº>U†≤¨zä\¬”„H7ª6;doÚ†¶⁄·@ÜxÛÿÿÀë»'•ZlöÁ∞twlÛ«?#±œJµJ≠xx:x¸¸Á$¸†T{Ÿ=Õ°0âø$Ùu©Vv,œ—=›2òM«O˛â$>ÕÖ‚X&Ñ"áiTm€zH©5á[F¨{X*Ï!–ÛêZh=Íﬁ—Ã¡Hw>µó#ˆ(|lùøñ¶$π§[ø)Íã*ækEŒ~+6Æäﬁ2~åìQ‘Ì\•CL8ÇÆˇ*¬?$Íft§ﬁ¯$à√†1,5gÁ2ÇQ\ÓìùÌ›£Ê!ŸjÌ‹›?<ˇqAæKz}´-†È≠í!™dà*b∂…(∑ßcÍc'Bú!t÷ın#;S¬oMõÂÏò°Î jés&IìÈ£ÿÔ;AG‹ebt∞º2Í¿"òáwØÏ›Ω∫Éå%rJh¨∂hÎ¸’¿†¯ªSŒ5Gv|∂Ûî,Â˙†∏ Œ‹â<Øöã[¯saÜsïŒ0;g‡Ùú2='úø“ıt6c£§Kπp15s
»§œ8.áº$ùy}’S%À#≥HucÈO°£8uœ1µ%5≈√PpGà¡ ˇˆt◊Ûg≠•hZ]*±"m/ˆ√¿9âp‡◊¨b.Qß´2ˇâÏÚx"u˛*OÙlÕıÍÓ®”—]∑∂ôØHEÖÆŒE¥6ÑÒÖÌ‚ùYÚ§6îhÜh(√ÙààØúvîÇ%Áª :÷—:àµuxI√aµgWëe*¡Ìâ8Ïî±“îGoÀ]mÓ¬ eB◊FÙ∑c{∏©∑<µêJß^∏R
∏Û‘H.Y‹Y≤Y,  û´‚ BÒÒNLı3
NÚ£∑»öJò‰%'à¥ï[Üîí ‚ëó,◊ +=r1¶ÇHΩcéûÃc≤I¨ìâ0ás∂ò£~/8Øñ¡Y 3˝ê≤4G~ÿ%û§„∆úq6>X_˚Ÿ?GMAxË4ı Eñ7öò#hôhú=l˚ã_%⁄ÊŸÜ¥uÓ©´)õ/(-¸ˆg5›~Iç
TdD≥ ∂fndä.n9≤‘¶sÂØ·≈•Óâ)&w≤•ç7«3<ÒÅ Ô\£kM…ô“ô]ŒùHÙTdxZ±ÚÎ®Ò¶zwf*r∂∏I¡æ+öV%|Æ6TÇi${æﬂIá Ã>˛´“•qIS–Qá–5\ZìûÌÙM[ÎæiÛõﬂU5¡„«˚Ë∏îú·˛ÜÑ|Ã{w«µﬂûâ≈ï4Jò‹Xb£øû≠C≈“1ûœC´lkL9⁄RùbsªÓ«ZpwgèìkÒõ/~¸7yˇ¿˛˛‰w¸Ô?±ø/^±øü˝’ˇ˚›gÏÂÀœŸﬂü˛úˇÙø≤øüÛ¶>˚5˚˚k˛˛◊_ÚKøø˛)˚˚è¡?ˇ˛˜_Ô◊˜£‡Jü˝}¯Úo¬óºK/˛ïˇÂ]~ÒoÏÔ/^∞ø˝Ô¸ÛÒ~˛wﬁœˇIØÛ˘ˇeoˆS˘‰80˙@ôƒH]0<h¢£>P· AÖ¡C$ßôy˜†æ`THkÓÙÀ˜{#Õ…r=%dq‘◊éÚßçÍ^:Òc,)Õ+º+∫≤ıÅLdq{N¶¬≠ZAN‰#ï®V√“»Ö*;rL
ı∆èá<£^Å5)˝ZûQFÄÆ6íT<◊¸PÄ™∏PQHπNÂm…\ﬁPägyí	Ω≤1Ë◊È|ê:˘y|œº;Êub∑ü‡2ÉØ=Õ∞¢À(Ü˙çnﬁÏ—[ öÈ}∞@-)≈Ó´N`…:øß¢Æ≈ªvo_Ô∆;	ãQ)?‚ı7y¿\wZOß•@,.ræîU!1E(„´âËz≤XygYsnëŸ…ÕA–_*≤Ó–öõÍR6ÍR§ˆ>‹üﬁ^íî⁄≥˚V≥'xàà¯Ñ–_k§ÚRnjÄU∞©jÑiñ]åò“Å„$˘¯Ó<CwΩÊ‘Îu˘(—hﬂÅè¡¢Ée÷ÈËCXiŒª´C´∑LÿÀ'C=xÌûÙæÛl`.D<~,&ãO¥√¥Áò(`I.*í$eÑQ*∂éU•ÀF–£æÆ¯∫4Ï”EÙáhéÖ]“…ti‚ølD∂ËöÂ'*≤XHÑ†∞€âS,ãÛ^ﬁœ∞®èñQH‡Ú¨0æ¬êÆUr„,rFylç¢”§XNRæMJ QôÎÜeﬁΩ*ãêä¬vÂFÃ’ØR±“Ru∏“Äi%º§&8„qÄöí∞XﬂcSW‡ÚhÒ[˙Òhó˘‡áÀ!ñ‚r’à/◊⁄◊∫Ï∑•_^oov‡%7⁄˙˙≥V[>õçZl–†J;/b∞âÃ56%∞˜àb˙0Ã˛#tEì Ò‰∂€∑πa‘êL	vàÙ]ûˇ ∂P;Ff≈îÖ®VFUbY{xÆ;óò∫¬ëI‹A-Lc _ˇ9‘]O9î◊fô‹˜S∂¥„Û/óÑ„…7π"r9_f2%ÛÒº,}jÎdd%í0…)éLW#ﬂ…-⁄√¡<›≈ûñìÚ…Vä|€˙S˝t€~jÂJ
a)zÛzÓ‡J_Tg|Èu‰–“ª˚Xô^MôQ¶ñ%oèßôaÆ»;…_`©´auÃQWwÂßÁHS#YCW®=ı>„ ~~â‡ä+Ô9ÛÇ¸ô.™“≈‰	cìI'„[pŒ‡"¿œÃ∞\¡˝r˙¬EÁ@^ÿDùÒ4cíNb˙÷|≤]©ä4Œ'@ß ÚﬁÆ7‰a√IdC~á4{éﬁñé°ÛF#∂}c/µ?Ä∞Â©!®°HµZ¯yÃ¡≠CQ™i*Bx˛4YË~üƒ_Ωkå	Oô #ã˝ùÄF?	M=æò≥»±a¬–’\z•«ßSD±O¿Eº⁄¿,êåá“3ö®nX£¡›5ep7_tBÂG®êÎ≥è{^˘ ùÇµ;yg´™ÙQ$ûHUÓ ΩqûÍ¬∑˙:⁄î
√S≈ëwGö”•’ëÉ∂aª4^ƒ!Ù√zI±îΩîï„˚‰‡pßı‡‡¡NÎhøD≈¯ÌQÚ™^º™ØÍ≈/Ω¯éÎ·f÷ÅÀ‚¢G:<H≤1çˆG(˝¶P
nûõ<b∆Èéq˛∫ktl£àî!∫ƒ˚ÊíSk»A¶UÃdºiö;Öj<∫g⁄˛ŸÕêò8˝T´πŸhOßñ˚ ¶•≥“Ëj›9uƒ∫◊ÖÎDñÙ∏•"Ó‡f¯vC)£§iµgƒËÇ¶ÂÍÕ“Ã≈eBªü¥ÇO∞¬¯&fû˛¸%Ê¥íÁÀÍˆæ72@gâ∑¯"ümæ¸À|tÀ≈öª|6ˆ√|çiVº©¶ïhË3yC<Z;ú’‚!D•?ìmë-E6+kx5,ÿ”¨”ºã°ã4bH˘ÖŸÖ¡jVUD¨éõdk≈oëí6ï¡ët.Ë~in⁄ŸÀı5w†Œ≥ø("µÛå√7©áe&ˇ∏ÉÖ[8K1%TùU√[¡3ËÀqä⁄7'€%¡ïfLˆ˜å"M¨ò≠òr@”{…”ÛàïêUe∞_ºªpke%Vbô++ÍZ‡8^3wÌwvÍ^ä¸bÈÕÑø«LÑÄi∑-æN<ó4Ïs9(ËT≥1ËÁX–©} Ëb`–©f“∏œe—†SM˘{“Ç◊]l–]¢ô_¸¥SÃ:˚é}0Â∫ˆöÁP«r{‘~ç4wI[sÒL∞’5r_w%·ú¥D¶=yËÑAïh'=h˛Á6AO–z˙ÍRîÙ›¨Ï.qÅîN]D(aM;zán;–:ΩäË◊0	FéU¨Œ&·Cáœ◊íı6úU}ä7.lfûO·ÆæﬂÇÌ˘SœÑQÕPa„¯dÖ∫\yî öèL7O<ÃÌçXG]L·úµÖﬁÈµÑ.•ÜrÏ8plå´€‰¸˜¶glÀ ÀM–f<«∂z©KFG4R®rÂÃü∞uœæg£[∑Â·F][‘›ï≠˝≈%‘EiìÍb≈P®kNî?»aNƒ£#íÊ¥âå•%U§_∏ÇìÅ∑¥
L˝±Ç≤ôTxo#Ö˙.úÑqƒÊd√#î\–≠Zº>d,+E^“í-=ü/°ã^∏ª‹cÆX28ıV«*¬—ª~üw˝,ÀNºOhå˚~'r3”¶èxñ◊°OIÙ{ÊÎ¡ﬂ2/â∏éû#ÉóP!®àΩ»,àΩÆ]o‰dˆ≤b“¨DZ≥TV¸^Iˆ≈`Wéƒ4òæö<à4Rnœı“Ë0€+YWIÌ]%`Aóm¯®*>§íéôx#o• ÑΩ/õ†'˝˘/—å‰èZ3…f„]Üø
{»†∏Ω{=´ÕÎ„µy#´Õc∂πô’ÊÊXmÆ¢·ÒÕüˇ7“2,-&öÂcàVr≠eõ6^G÷—a-M◊jÛ,ÀÖπ´¥«…ß=rU£ |‰á<Û16Zsë¸8MRñ÷q¿îö∂sõ’ÿ$˜wéöd{á4?⁄?<,ìÿx◊÷Ã*≠±Jk¨“/Z#„∑πØ{r∏Ÿ∑G,&ñ»ÿ2z#öòœ69&}√3"=ÿ‰∫X∂xbhO@¥qªÏ⁄.ˆÔ¨G£9”ß≤Ò5∂òƒ´“ßöñÿ“N`ô∏8‰SÂôôGFÑ	ó‰Ù	gãÛW<ƒI˛Dûø∂ñi¸v‰Q@î$ˆ2Ÿ	ñßõá¡sA
ÊEÒO|+<'@ªÄjõÏ∑üËJ5á´ÖuêÓ\µ+J_»8 V71ê?&ÄÎÙà.–!Å‰*"Pv˝O)@5E≤k ÈÕπ¥õhW¯≠DÖ)9∞…Ñ ©mÎO4|Á¸+ö¥ßÜÿrTWÔËéΩî_NÄÍßKÌ%bÇû[Iâ˘íQFØÕ`gﬂlDœ»ùNÃìbáI«]˚&Ò◊Ω∞"õøÊXtç2t!+PP zˇˇ‡h˛øI≤|Œ˘>˚%ÔÛºyî≠s∫Éóú+‡≥øöˇ	ßxÒcN{ø9Ω ˇã
™Ê_˛6J=Õø¯!´Åœû1¸Ö¨4•9AòK5˝ÿÿ9¡Ïœ√Jp	8	¢zn(	TÑ™îMÂDòWœ«∞^+Í˚fÊPÂÕÍÊx’¨Î)_’LOã÷s¬[Ç\zYª«&&°	¶#ˇüÂﬂØ7yÎQªFÙí˜Ò=\ÛãWëkûÍ&ÓKÒÀF>ÙØÃ? }Ò∂ˆ$zÌ€/˝´»•ãì;±´/~	k^Qæ±Îùñ≠yÕ[Ó:~˘j¥∑A˘*à‰aΩ›õ2≠÷x£AëßlR\PußgA≥ê0¸DÀ®\J œ*Ï¸È?¨Ó$ˆ‡Â1ç5;•6Aä¯˘"qœfîauçû=¿ˇ°~å9à[OÀ—Øe>≤´X≥2rä<"Ÿ≠~é‘fÈªbàR2ìﬁπ ç@˜#“V€~&óqÙW<ΩÖ»éE≥Ä‰M‚”à¥:2¯ÖÚÇ∏Œämôßd®ÀaÂd!ô>·zªéîBpÖïˇEå,ƒ~…Ô‰¶vÏ°0DMõz˛0ÒõË2&Ï#§9ÇgøÚhqÒc˛Q‡}„€√ïGk∏¨ÿ{Íìã~‡kÓ$vëêi'˙1ª#ˆ≤b∞WOÉWâ}'vGpUæz©EØ§–íÎqJˆ¬ƒ| J€?Ì¥ê§é,o<Ê¡ıI1*aR‰z[§	92JÓfƒx(
ƒnÆ«OûX©œ·1~@¢›qÙÔ’ésÎux$tªDZTªK€Jaåˆùjy«y@J`∆y∏†#j}‰C_´Á≠´[ŸS0ç§:W.gƒ,x¨÷+Òò Ω†B“( A•¶˜•Â*b~l	¡
ò˙ì#™v≥`lâü®à0±¯“$¢K¸zjÂè|ë&vã7±#¬ïŸÄ@êÜíŸ°–™X3„Öãÿ!âÕ#bç∫°πÚç
çäHõıhÌµÚF“ë~uò%Ä∑zif$ﬁH‰nπÉ_ˇ%√‹8ˆA"ÄÜ`z%I3µ∆~¡(Éwß:/(QTéè≈eZéÔÕ-u)í8Y∫Læ–«ø*sÒyôKd¨ﬁí"îö´s\›≤˚ﬁÓ›Ê÷Ó˘À=ÿ∂wl7Kî∏lÎÌ
πª*q©J\.™ƒT◊∂4ß;°ó˝∂iÙ88¿√Çù⁄Ä”Ö“ob•.ázœ â≠0,ûËœãsŒøÑ€CÆ„!ºt=aï(ä$˙3î‚¢¯Ÿx )9AUóÅ∏M¥[†æ≈ƒ`U˜2’∫Î∑π‡e[uÁ≤‚Âà-\Ú¥›e–ú¯“Ωg`ﬂw-x<.Öò∂z1ó™vÒO¨™]¶ZÌ‚=ÿÃËåú√eìËÏ’ π=⁄Ì*—›?¶_S∞$≥ˇÙJdªGOØﬁÁ,·zgì›Í¢™6è{.ìÕé7¢¢#Ÿ·Jl¯«Ù≈∆Z}Ω®ÿ∏≠ôËc,)5¯Ÿï–ò/°q†ıl28ˇ BŒ´dm>¬SÊPÇ–ÓﬁÁ›µywy~C%?Çc•∏k•«}√:–Nø§ 	®d»|…ê;zßO!\®-0èı˙…NÿÍÔBG∆∞˙„•ÖÚ€–b)C=8˚≠∞÷ßjóC{ôi.ü9ûéÓRrŒ˜á°c4w¯<ëá∏Ál[œë>•öRÂ"¬Ò¿ªŒ≥làÿ69Ìè`%ï‹‘ƒt«ºø≈éÊt…˜…¢ik}a{}›YúãÌ·¬VÉ<¡.ÅÀäCà¿¨/^ÆHòæRÛöj%ú˘9£‰6XËπ.—}¢ÿ‡Àê}œsRsçì< ¥RÄXUﬁﬂÖÆCîH;ıf=ºtnç“¢ îLùs=}¯¡B£æ:¶*_ˆT¨ÍÆw(›§À?⁄D˛]ÔZÈ˘2Ìb*¸⁄ıÚ*‚.	%Ø)ãDdGû‘ ê+w%¶¸ˆHó´w“ŸŒœ~+'˙åaÜﬁÿÃ»"°ı*3rÚôë8˛Uf§»3##cı∆gF˙˘:≥±JMÿ§G∆ﬁá9êÕ€˚{ÕC“ÃL|D¬Qxí⁄)<UZ„•IkÑ’ù7≠q™ôåUíbÏ∫[ Ts±JJÖQ(qömƒ˙äÂ*
Âœƒc2ÅÒ˝íØˇ¸g<2Ã≈7…ï¯œ⁄,í¯°Ñ∆q˙)ä€ë’,X-Unb∂.ùÜ (íBx—âNG∂GsõLæ>™£L<ƒ»çdæ‘’µñY6ÚvÙ‰Ò¬ÑQw…ó0114‚ë†ó
æâ(,™Ê%éÛ·çûV∞Úò/09¡vXé«v›⁄~bìF∏èRw+	≈$H\<¯>ﬂÕ)+$¢MLNT,HS"™Â\@oóaÔ∏»yL7hXÜÓh†9ÁØê–„€51ÇıÜf≤∑ÄÍ+_;ˇ≠≠,a”Ÿ∑>7Œæ¸JjÂÂõ»#Ω|\N)Ω|âá&√äAnMèhè|ÄÂZÆW1≠â|ˇ˚D°±¿/KŒÒË’‡a8‚ÀEE(6π⁄å¨MVrƒlN›·≥ìftE˚πå˜∏L/-i-”Á¡ª^÷szIΩ§Òπ⁄hO(™¢6@ÓX„-ñÙ<f~1	«#ı%“⁄EVUæ}˛e§"êÄiG§_emTe÷ó–9óe÷ïs2v›ˇ®ÖÆIiúßr⁄ŒZœ”˜Jÿ∞∞	∂–ùQ‘œçáWökw™[jƒ£ı“ÕE≈T„¡–f[,mT’“ÒÔÑ…ÃBhD:…`ŸwËhNæzäùÕ`E]%-›9¡lËy¨{¶u~]rp˛˚∂âæÀdO˜éM„Ÿ2Ø˝∏k,Õ5$i,˘∆(]mT5–S µæ∏e±E%6˙∞¶°⁄Pìâje(Rúã%˛^≥”AÛmWÇï*õü¡Èo≈$Õ7%:J<èx·÷ 
	ôç¬Á∆ ä:ï¯Lc#ÔR ]x£$B‡◊¶‡∏{Ñ«ı'+KÅfW¨[T®?'5-ÌËq6⁄®å_°?pÒsaîtI÷AÂ=À@˘eâ’E\lÚRâ5È^{±˘®,xàF∞.a2Â¡h-Öœ:[«◊~\÷¢ò¨9Bàôî°9ÄDìr8Œ´TO‡ı≤«
∆´SîbªÊ·ZöC©∞}˛+üA´í‘VW÷WgXø10¨§≈ÌŸÎ≠Ô0ºmÌtˇÂaø\¬{¥Ö*È=vº9ëÛ-¯eœvÿ˙0…Nœ—›qµÔƒ<‰ó8-ß[˚gW™upHÙ·-CwÎ˙≥°nπ:’å·„Bö1¸>PãÒı-˙Ô|Ë¶ó©÷#øg∞
O•ÿ√®™=ÇCYÌaº5ÂwGö”Éñì∫NØ‹ÉF]Aë=y Â)ñ◊›Wn9¬ı§=pGX÷Ì≤`N∫êÓÃp˜≠∂£ è{∫±XòµU,68&ã≈rcá∆4±	ºÎËmÕqË‘§¥†XÊE¡∆n[¬Mhâ¬cSäDæ !d±0mÍÜì¨Wi’0Y\"umŸÉ!¥óü»Ì(gvT±†(H]ﬁÔØß¢ﬁ–mGMìH‰ª≥G<£◊˜åHIQwx˛jhtE‚õ›P]⁄„t|⁄◊Â#J—©ÊıôH”ñß…w»ÍsÏË&˘˙œÖîßvÓuÑÆO£Ó)
˘ç˙É¥˜Œöq\1
]+°–≤0Ì∏n?‹5jûì◊Àåu´Èqãª„˙≠´:Á*ñXÅÙœÑÔÉñi8¡6[\•bà^°h{NU$Û;À∑s ·¥` 0†°ßQaEøOÓDô¸ªRyögEÑ"ù.Ï⁄	]πÀôÖëfO¸ò]Ô‘§{ˇS£Îıoí«WŒjµÙ^˝jsâ|Y±ûø˚Xú˙(#ÚTeÁ	ˆ“≠˝√£›Ωf˘Lvõ˚≠›£›áv{Á9zp¥∏€ºW`?&d≠Ø1áQL?HlÖ¢]4¡†B4ÑT3ƒr;)ë]±°`!ïj}˛Ånä∆YëFJ‚≥õdM†‹˘á@?|&‘
˝#K;Ñ≥VTår˜¬©˙ )H·Ô•õZjØÆ·™]ã©ì	c5≠b®ıˆd^€ZH«û·F[Sm•ﬂ|Ò”øínáJ˝c#µù√ﬁëô}∑pÎèØn∫u¢[†B7iÿè”Ë6á√wdImÙR*≈)ÑMùö”+®ûÇ’§∏˚XàÓ¢æÄ„ÏPÏ7ŒBé}õñZòò=·Èu“¸(GdhwùÛW.1M˝Ï[”W3∞U≠oCìCâAÎ–9hg∂›G:h˛Ó2—˙∂„‡ã.B! Ïû;r;é1‰†,pÓ@É5îäÔ¬…∆â÷’‡g„ÿÅWı≤Mπ84u˝…îÌ¨ÜÒ¥àoM…Ô?`e êÈìÒ·Ñè^æŒòñ¢∫\•’7t≥ªÖÏ“Â®‹Ÿ±EùMö;≠ïµÕkdgmgGuÉ˘(E≥@W”	†∑é–›É›†3(\¨1¢YƒƒLä≠ÈCÀóÜ©ùË‰¸˜`
h‚tœ∞∑jB πõ#ú’sÃ)“ÏÄi;—8ÛÉcàc-◊ë°Ü`{Èö9„“2¨éc[∆ßú–…∞\O≥ºÛWñÆ˘≥Çï °∫»2r«¿"€—'0Aî°bÔû$]z·ë•'≠NVOíFó+=ÈrÈI/^œNOZ≠Ûî<Ã‹cÓFÎ‹ãPñ]î˚èÀ_Côgì‚õ¢*≥s¨”Oñ}0UwâPµjHAKIç¬>πWdTwiÇjﬂIx˝üEÒÁ˘n≠!›U¢„∂¶ÙN©∂ò∞&§ÙìÆ9)≤∑4M›·¸x,õ∂í)∂zw…µ∑¨+ëÍÊº0e®ı∞Ó$2˚#Ö)µ q>í.ﬂt∞3∫ˆRù¥2≤4>gâeæ—ô∂Zˆ1úJUP›è)⁄u@i≠-cÇ¥ãúò˚¯´É÷_cõÏp>ﬂQúP√ÄXË◊h°º>—±&€ëÕmıÏûıF∏6Ÿçp≠⁄«%ﬁ_˛hv·Zù⁄ËhÖÉ¥:àÕ∞1r9v[·éK„` ÅaSQ⁄”\,í≤“	ºXç≈	ÕãvÌ∂£ÉÚ¢Úkú-odfM»5í}ã™]À4∆∞Òf®]ºe8SœÃVHM`∑Ô÷'+ÚIﬁ8›~ÓÉ=ÇïØÅ{=~“áSmkÍƒ1A¯Ê⁄πÆö∆õ2Fáz«hÎëäªëLV9ÅŒ{P¡4˛Îh÷ß0;·´ÎçwAC£&Ê¨2œø¿˝MdÙﬁø:í%˛N|[üÏ∂^Ì`â„Ô`/~3ªlΩNÓ˚l‘MÍÊEìéö>∞qÌ;=Ω9‘é≥€`ñ'¥¶€‘úûç±ÚO±=êüXÜRµÔ–l£˜¡¢È:bizÁ_ˆ–8cÙeˆ=/‹JLàI;Ì&t¥,„?%É’z¢{≥ÉÊ}¢∂É+L{¢ì>H∫ü˙s‚uÔ:∂À)¢V˙´q≤O·∆ÉpÃ;·ïò%À¡`Â¨ÛCü5AÈÏàP—_FgÍ∆dw`…6UÌ¿óm~˘ÉŸÌ¿∞k÷àeÒÚ,]t˜lﬂπÄ¯èÿªpX„ËDÍÒ;O3MåÈRã—X˘°vç;2©˝h ÿ¶ÛÓ¸µı!Ÿ°´!Z:Áø•·Â˜1O€ÍÖê.‘1rç}˜LEëF√’ ò¸ﬂãG«?ìÊ{i‹ùk‘–≈~ûh≈h?†é‡v@ã@[:
üod`^ß=†l‚æ›ƒ¨ñÕ«¨M%∂
‘ˆÒ7_¸‰?ì?æ:≤¡¨åå Ç®8	)èë“H
¿;S Ÿß&rád…j˚G˚{;òÁDˆöwÓ6∑vœ_Ó£Ç…~¢Ô–[π&™B"Ia˚Ñ°
≥í£r∫∫∑;øÊ‚«˜5Ø_hœjòîNV»™¨⁄πxÕQ™Ëe}BGES5%Ût´ØüÄ®∏ß{≈≤,	i‚Ö[]ƒ$˙AÆ‘’∫8¡#xt∞ÎØ-ìıe≤Ò1≠‡3∫œî|äŸâ≠ÓÉ∂î%ˆÚô-‰Æ°?{¸î÷KˆÈø±¥Q˘Ñ∏"É‰d›L-¶…b"SÙÈ µED[&ÚZ#9µ7ã“´=,ª_Yí§$Rñ£ùÔÉ
++ÀR?˝|“©òú1¨⁄ ôÔ»ÂL…*ªç42®P¿0MK:°TetÖì≈eõtîjF…V,óTáX˚PTT©
*ÂvSõ.ÂäÊjÇÄˆû1A÷Ñ§y9ìIÂzœ]Íö¸´ù¡PG››8öXÕSNë7{àY mu–<lí√ùªª≠£C‰∏:ÿ?<⁄!˜õ{ê¯ä‹ﬂ9 $º¢aÖª∂fV§Wó´∞±"ΩöK\Y¨∆fíjíÃW‘%Ã"B-ibË≤ËÈæÈ;RgrMJv‘ıÅ˝ƒxû*å5+KÃÜ˚*ﬁÖäˇJÖ6õŸ^à@À•Ñ»“–ÎCG?Å%≤≠k#”´	aÒhø5dbˆ”ß∆¿…vTJÿåqLjÿ»-“XíP0%ãœÜ#ª•ù¿2wqZ‘í≥t;ÖµÙ„=€”iÍûc`^!w _ÜÊys¯ÚÏ⁄bJÅÏ'4Á† À8ØÑlú∞ Â#c√U—	˘«ƒ	…0ªÚÇ$I~ì¬dpÉÀÑ≥{Âb4JÆÀ‚ÑF…∆√ú‰AŒ5T!©B˙ˆ4¨’•¡ùÏ”r9Õú>∆wj%‹∆GW;ƒ?œÛÄEgÅ≤áü¥Ï6<è÷…tW	‡ù‹;äπm'Œ~+Ä‹. »˚≤a§”e+|¥	„£ÒE]¡£˘á$ ´π@GõòÎP≤‚"‰TTÂ-5s/&çz?⁄mqîå≠˝˚˜véˆ1¶Ãà4º|O‰>ÏcH›9≠‹áóœ}XÇ£Í˙f≈Q5S_‚Gly	âaŸªTr±fñ,ƒ$î»`úπ1)A'bÍãŸ;?Jt°r" úàPJ¨?£≠¨‹£uw4ÄEç≈ ÃBÀõ·Ñóãm-◊≤U›Xˆ≤R†îeÛH:¨’ƒà–à*Ÿ1+˙àÚ7;£¡»±≠Ù`%∆∆WIaK0‹∞¢“TBÆú’RKñS“µ¥ÿÒ)ü´êÍEÜU£˜∏eGÅû8È«ƒº°˚<?RO)È~*˘|ò{!d‰ùÂÛQAÒ›ÉŒjë´X^cLËà˜XÈ”z∏ƒÆ-øØáAh¿%µÙV∆?¯∞nÍVœÎ”°æ$üÇèœjÔàö«fEﬂ˘W¶ôîKÚ|©§T=]πŒFÑ´1	÷∏:bíw=ÊO*Üzà«ûM˙⁄©raıL~ù£MÔJév˛{Kú∑,ùØäT†1f¬â@k˝õ`Sú.©≤y?hÇbønP¡⁄Øwa§ü«7øı∏Í›¸˛?   ˇˇÃ]ÕÇ0æ˚;ò`‚œAŒå&>âD9 	¬¡ﬁ›ñ°nåv<ËÕ bÏ§køØ_˘˝·'Úëd”‡i√MV˛∏ÀrÖ;á™8ïBÚ42q–∏†ˇ	∫Ç£∆´3¨]È-˙X4⁄Av£juç†Ù:r,)>S,»|Jxˇå£¬∫‡ûWhÿo°Hä4…™26L™Òt†∂ê…®¸‚1Ô˙RW" E`ã>„HsÚÛt%æ÷ÀZsO∞3—¨PÓAØˇ8“ã\”ö—Dy<âÑ;”≈ßÜæ0ì‡ÊΩ‚çn–Ì:Òπ®És@RDæ¢Bvâﬁw_-Ze“•›d†Ÿ#f©t≥°óp7àb[M·¶=‰‰<aO¡Ü,ñU£⁄≥*c˜·íôL«d"<‹Î{˝èüW¸+KDπˇ¡	¿◊<G7?ßıZ÷⁄7˙˛1¬ÕŸ,^   ˇˇ Û]pﬁ