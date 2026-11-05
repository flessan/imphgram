import React from 'react';
import { Sun, Moon } from 'lucide-react';

/* ============================================
   ICONS — Re-exports from lucide-react
   All icons use currentColor for theme support
   ============================================ */

export {
  // Navigation
  House as IconHome,
  Search as IconSearch,
  Bell as IconBell,
  Bell as IconNotification,
  User as IconUser,
  User as IconProfile,

  // Post Actions
  Heart as IconHeart,
  MessageCircle as IconComment,
  Repeat2 as IconRepost,
  Share2 as IconShare,
  Bookmark as IconBookmark,
  Trash2 as IconTrash,
  Pencil as IconEdit,
  Pin as IconPin,

  // UI Elements
  ArrowLeft as IconBack,
  ArrowLeft as IconBack2,
  Plus as IconCreate,
  Sun as IconSun,
  Moon as IconMoon,
  Settings as IconSettings,
  Shield as IconShield,
  Info as IconInfo,
  MoreHorizontal as IconMore,
  X as IconClose,
  X as IconX,
  Check as IconCheck,

  // Content & Media
  FileText as IconPost,
  FileText as IconFileText,
  PenLine as IconPenLine,
  BookOpen as IconBookOpen,
  Eye as IconEye,
  BarChart3 as IconBarChart3,
  Clock as IconClock,
  Tag as IconTag,
  MapPin as IconMapPin,
  LogOut as IconLogOut,
  TriangleAlert as IconAlert,
  Flame as IconFlame,
  Globe as IconGlobe,
  Sparkles as IconSparkles,
  Link as IconLink,
  Image as IconImage,
  Save as IconSave,
  Maximize2 as IconFocus,
  Minimize2 as IconMinimize2,
  ExternalLink as IconExternalLink,
  Mail as IconMail,
  Music as IconMusic,
  Video as IconVideo,
  Type as IconType,
  SlidersHorizontal as IconSliders,

  // Extra lucide icons
  Copy as IconCopy,
  Hash as IconHash,
  TrendingUp,
  AtSign,
  Smile,
  Frown,
  ThumbsUp,
  Lock,
  Unlock,
  Globe2,
  Star,
  MessageSquare,
  Send,
  List,
  Grid3X3,
  Filter,
  Palette,
  Keyboard,
  Monitor,
  Smartphone,
  Tablet,
  SunMoon,
  Languages,
  Mic,
  Camera,
  Download,
  Upload,
  RefreshCw,
  RotateCw,
  AlertCircle,
  HelpCircle,
  Menu,
  LayoutGrid,
  Rows3,
  Clipboard,
  Archive,
  Inbox,
  Timer,
  Trophy,
  Award,
  BadgeCheck,
  Zap,
  Users,
  UserPlus,
  UserMinus,
  Compass,
  Compass as IconCompass,
  Repeat,
  Quote,
  Vote,
  BarChart2,
  CircleUserRound,
  PanelLeft,
  PanelLeftClose,
  PanelLeftOpen,
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Loader2,
  LoaderCircle,
  ImagePlus,
  CloudUpload,
  FileImage,
  Play,
  Pause,
  Volume2,
  VolumeX,
  WifiOff,
  ShieldCheck,
  ShieldAlert,
  Ban,
  Flag,
  Hourglass,
  Radio,
  BellRing,
  BellDot,
  AtSign as AtSignIcon,
  Wand2,
  ExternalLink as ExternalLinkIcon,
  PartyPopper,
  Brain,
  HandHeart,
  Handshake,
  Laugh,
  Angry as AngryFace,
  Annoyed,
  Medal,
  Crown,
  Gem,
  Rocket,
  Coffee,
  Sprout,
  Lock as LockIcon,
  KeyRound,
  Fingerprint,
  Smartphone as PhoneIcon,
  Trash as TrashIcon,
  Pencil as PencilIcon,
  Star as StarIcon,
  HeartHandshake,
  Users2,
  MessagesSquare,
  SmilePlus,
  ThumbsUp as IconThumbLike,
  AtSign as IconAtSign,
  Vote as IconVote,
  FileText as IconDraft,
  ShieldCheck as IconShieldCheckPlain,
  ShieldCheck as IconShieldCheck,
  Send as IconSend,
  ChevronLeft as IconChevronLeft,
  ChevronRight as IconChevronRight,
  Download as IconDownload,
  Users as IconUsers,
  Camera as IconCamera,
  RefreshCw as IconRefreshCw,
  Calendar as IconCalendar,
} from 'lucide-react';

/* ---- Composite Icons ---- */

export function IconTheme({ dark, size = 24 }) {
  return dark ? <Moon size={size} /> : <Sun size={size} />;
}

export function IconGif({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="2" width="20" height="20" rx="3" />
      <line x1="6" y1="12" x2="10" y2="12" />
      <line x1="8" y1="10" x2="8" y2="14" />
      <line x1="15" y1="10" x2="15" y2="14" />
      <line x1="12" y1="12" x2="18" y2="12" />
    </svg>
  );
}

export function IconPlay({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" stroke="none">
      <polygon points="5,3 19,12 5,21 5,3" />
    </svg>
  );
}

export function IconGithub({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
      <path d="M9 18c-4.51 2-5-2-7-2" />
    </svg>
  );
}

export function IconInstagram({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </svg>
  );
}

export function IconTwitter({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 4s-.7 2.1-2 3.4c1.6 10-9.4 17.3-18 11.6 2.2.1 4.4-.6 6-2C3 15.5.5 9.6 3 5c2.2 2.6 5.6 4.1 9 4-.9-4.2 4-6.6 7-3.8 1.1 0 3-1.2 3-1.2z" />
    </svg>
  );
}
