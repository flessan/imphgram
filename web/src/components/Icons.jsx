import React from 'react';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  faHouse, faMagnifyingGlass, faBell, faUser, faHeart, faComment, faRetweet,
  faArrowUpFromBracket, faBookmark, faTrashCan, faPenToSquare, faThumbtack,
  faArrowLeft, faPlus, faSun, faMoon, faGear, faShieldHalved, faCircleInfo,
  faEllipsis, faXmark, faCheck, faFileLines, faPenNib, faBookOpen, faEye,
  faChartColumn, faClock, faTag, faLocationDot, faArrowRightFromBracket,
  faTriangleExclamation, faFire, faGlobe, faWandMagicSparkles, faLink,
  faImage, faFloppyDisk, faExpand, faMinimize, faArrowUpRightFromSquare,
  faEnvelope, faMusic, faVideo, faFont, faSliders, faCopy, faHashtag,
  faArrowTrendUp, faAt, faLock, faLockOpen, faStar, faPaperPlane, faList,
  faTableCellsLarge, faFilter, faPalette, faKeyboard, faDesktop, faMobileScreen,
  faTabletScreenButton, faLanguage, faMicrophone, faCamera, faDownload,
  faUpload, faArrowsRotate, faRotateRight, faCircleExclamation, faCircleQuestion,
  faBars, faClipboard, faBoxArchive, faInbox, faHourglassHalf, faTrophy,
  faAward, faCircleCheck, faBolt, faUsers, faUserPlus, faUserMinus, faCompass,
  faRepeat, faQuoteLeft, faSquarePollVertical, faCircleUser, faTableCells,
  faArrowRight, faChevronDown, faChevronLeft, faChevronRight, faSpinner,
  faImagePortrait, faCloudArrowUp, faFileImage, faPlay, faPause, faVolumeHigh,
  faVolumeXmark, faWifi, faBan, faFlag, faRadio, faBellSlash, faHandSparkles,
  faBrain, faHandHoldingHeart, faHandshake, faFaceLaughBeam, faFaceAngry,
  faFaceRollingEyes, faMedal, faCrown, faGem, faRocket, faMugHot, faSeedling,
  faKey, faFingerprint, faHeartCircleCheck, faFaceSmile, faThumbsUp,
  faCalendar, faArrowUp, faArrowDown, faSort, faCircle, faMinus, faEyeSlash,
  faCloud, faFeatherPointed, faCircleNotch, faUserShield, faMasksTheater,
  faFolder, faArrowUpWideShort, faHand, faFaceSurprise, faFaceFrown, faChevronUp, faCode, faBold, faItalic, faHeading, faListUl, faCheckDouble, faFaceSadTear,
} from '@fortawesome/free-solid-svg-icons';
import {
  faHeart as farHeart, faComment as farComment, faBookmark as farBookmark,
  faBell as farBell, faUser as farUser, faEye as farEye, faImage as farImage,
  faClock as farClock, faStar as farStar, faCircle as farCircle,
  faThumbsUp as farThumbsUp, faCompass as farCompass, faSun as farSun,
  faMoon as farMoon, faPaperPlane as farPaperPlane, faFileLines as farFileLines,
} from '@fortawesome/free-regular-svg-icons';
import { faGithub, faInstagram, faTwitter, faYoutube, faSpotify } from '@fortawesome/free-brands-svg-icons';

// One icon system, one optical size. Regular is the resting state; solid is
// reserved for selected navigation and affirmative states. No icon-font or OS
// emoji dependencies. Explicitly tree-shaken SVG definitions only.
const solid = {
  IconBold: faBold,
  IconCheckDouble: faCheckDouble,
  IconChevronUp: faChevronUp,
  IconCode: faCode,
  IconFaceSmile: faFaceSmile,
  IconHeading: faHeading,
  IconItalic: faItalic,
  IconListUl: faListUl,
  IconSeedling: faSeedling,
  IconHome: faHouse, IconSearch: faMagnifyingGlass, IconBell: faBell,
  IconNotification: faBell, IconUser: faUser, IconProfile: faUser,
  IconHeart: faHeart, IconComment: faComment, IconRepost: faRetweet,
  IconShare: faArrowUpFromBracket, IconBookmark: faBookmark, IconTrash: faTrashCan,
  IconEdit: faPenToSquare, IconPin: faThumbtack, IconBack: faArrowLeft,
  IconBack2: faArrowLeft, IconCreate: faPlus, IconSun: faSun, IconMoon: faMoon,
  IconSettings: faGear, IconShield: faShieldHalved, IconInfo: faCircleInfo,
  IconMore: faEllipsis, IconClose: faXmark, IconX: faXmark, IconCheck: faCheck,
  IconPost: faFileLines, IconFileText: faFileLines, IconPenLine: faPenNib,
  IconBookOpen: faBookOpen, IconEye: faEye, IconBarChart3: faChartColumn,
  IconClock: faClock, IconTag: faTag, IconMapPin: faLocationDot,
  IconLogOut: faArrowRightFromBracket, IconAlert: faTriangleExclamation,
  IconFlame: faFire, IconGlobe: faGlobe, IconSparkles: faWandMagicSparkles,
  IconLink: faLink, IconImage: faImage, IconSave: faFloppyDisk, IconFocus: faExpand,
  IconMinimize2: faMinimize, IconExternalLink: faArrowUpRightFromSquare,
  IconMail: faEnvelope, IconMusic: faMusic, IconVideo: faVideo, IconType: faFont,
  IconSliders: faSliders, IconCopy: faCopy, IconHash: faHashtag,
  TrendingUp: faArrowTrendUp, AtSign: faAt, Smile: faFaceSmile, Frown: faFaceFrown,
  ThumbsUp: faThumbsUp, IconThumbLike: faThumbsUp, Lock: faLock, LockIcon: faLock,
  Unlock: faLockOpen, Globe2: faGlobe, Star: faStar, StarIcon: faStar,
  MessageSquare: faComment, Send: faPaperPlane, IconSend: faPaperPlane,
  List: faList, Grid3X3: faTableCellsLarge, Filter: faFilter, Palette: faPalette,
  Keyboard: faKeyboard, Monitor: faDesktop, Smartphone: faMobileScreen,
  PhoneIcon: faMobileScreen, Tablet: faTabletScreenButton, SunMoon: faSun,
  Languages: faLanguage, Mic: faMicrophone, Camera: faCamera, IconCamera: faCamera,
  Download: faDownload, IconDownload: faDownload, Upload: faUpload,
  RefreshCw: faArrowsRotate, IconRefreshCw: faArrowsRotate, RotateCw: faRotateRight,
  AlertCircle: faCircleExclamation, HelpCircle: faCircleQuestion, Menu: faBars,
  LayoutGrid: faTableCells, Rows3: faList, Clipboard: faClipboard,
  Archive: faBoxArchive, Inbox: faInbox, Timer: faHourglassHalf, Trophy: faTrophy,
  Award: faAward, BadgeCheck: faCircleCheck, Zap: faBolt, Users: faUsers,
  IconUsers: faUsers, Users2: faUsers, UserPlus: faUserPlus, UserMinus: faUserMinus,
  Compass: faCompass, IconCompass: faCompass, Repeat: faRepeat, Quote: faQuoteLeft,
  Vote: faSquarePollVertical, IconVote: faSquarePollVertical, BarChart2: faChartColumn,
  CircleUserRound: faCircleUser, PanelLeft: faTableCells, PanelLeftClose: faBars,
  PanelLeftOpen: faBars, ArrowRight: faArrowRight, ChevronDown: faChevronDown,
  ChevronLeft: faChevronLeft, IconChevronLeft: faChevronLeft,
  ChevronRight: faChevronRight, IconChevronRight: faChevronRight,
  Loader2: faCircleNotch, LoaderCircle: faCircleNotch, ImagePlus: faImagePortrait,
  CloudUpload: faCloudArrowUp, FileImage: faFileImage, Play: faPlay, IconPlay: faPlay,
  Pause: faPause, Volume2: faVolumeHigh, VolumeX: faVolumeXmark, WifiOff: faWifi,
  ShieldCheck: faShieldHalved, IconShieldCheck: faShieldHalved,
  IconShieldCheckPlain: faShieldHalved, ShieldAlert: faTriangleExclamation,
  Ban: faBan, Flag: faFlag, Hourglass: faHourglassHalf, Radio: faRadio,
  BellRing: faBell, BellDot: faBell, AtSignIcon: faAt, IconAtSign: faAt,
  Wand2: faWandMagicSparkles, ExternalLinkIcon: faArrowUpRightFromSquare,
  PartyPopper: faHandSparkles, Brain: faBrain, HandHeart: faHandHoldingHeart,
  Handshake: faHandshake, Laugh: faFaceLaughBeam, Angry: faFaceAngry,
  AngryFace: faFaceAngry, Annoyed: faFaceRollingEyes, Medal: faMedal,
  Crown: faCrown, Gem: faGem, Rocket: faRocket, Coffee: faMugHot, Sprout: faSeedling,
  KeyRound: faKey, Fingerprint: faFingerprint, TrashIcon: faTrashCan,
  PencilIcon: faPenToSquare, HeartHandshake: faHeartCircleCheck,
  MessagesSquare: faComment, SmilePlus: faFaceSmile, IconDraft: faFileLines,
  IconCalendar: faCalendar, IconArrowUp: faArrowUp, IconArrowDown: faArrowDown,
  IconSort: faSort, IconMinus: faMinus, IconEyeSlash: faEyeSlash, IconCloud: faCloud,
  IconFeather: faFeatherPointed, IconUserShield: faUserShield,
  IconMask: faMasksTheater, IconFolder: faFolder, IconHand: faHand,
  IconSurprise: faFaceSurprise,
};
const regular = {
  IconHeart: farHeart, IconComment: farComment, IconBookmark: farBookmark,
  IconNotification: farBell, IconBell: farBell, IconProfile: farUser, IconUser: farUser,
  IconEye: farEye, IconImage: farImage, IconClock: farClock, IconStar: farStar,
  Star: farStar, IconThumbLike: farThumbsUp, ThumbsUp: farThumbsUp,
  IconCompass: farCompass, IconSun: farSun, IconMoon: farMoon,
  IconSend: farPaperPlane, IconDraft: farFileLines, IconFileText: farFileLines,
  IconPost: farFileLines, IconHome: faHouse,
};
const brands = { IconGithub: faGithub, IconInstagram: faInstagram, IconTwitter: faTwitter, IconYoutube: faYoutube, IconSpotify: faSpotify };

function makeIcon(name, definition, defaultFilled = false) {
  function Icon({ size = 18, filled = defaultFilled, className = '', title, 'aria-label': ariaLabel, 'aria-hidden': ariaHidden, fixedWidth = true, ...props }) {
    const selected = filled && regular[name] ? solid[name] : definition;
    return <FontAwesomeIcon {...props} icon={selected} width={size} height={size} fixedWidth={fixedWidth}
      className={`ui-icon ${className}`} title={title} aria-label={ariaLabel}
      aria-hidden={ariaHidden ?? !(title || ariaLabel)} focusable="false" />;
  }
  Icon.displayName = name;
  return Icon;
}

const exportsForIcons = {};
const selectedByDefault = new Set(['IconHome', 'IconNotification', 'IconBell', 'IconProfile', 'IconUser', 'IconCompass']);
for (const [name, definition] of Object.entries(solid)) {
  const Icon = makeIcon(name, regular[name] || definition, !regular[name] || selectedByDefault.has(name));
  exportsForIcons[name] = Icon;
}
// Explicit named exports keep the public component API tree-shakeable.
export const {
  IconHome, IconSearch, IconBell, IconNotification, IconUser, IconProfile,
  IconHeart, IconComment, IconRepost, IconShare, IconBookmark, IconTrash,
  IconEdit, IconPin, IconBack, IconBack2, IconCreate, IconSun, IconMoon,
  IconSettings, IconShield, IconInfo, IconMore, IconClose, IconX, IconCheck,
  IconPost, IconFileText, IconPenLine, IconBookOpen, IconEye, IconBarChart3,
  IconClock, IconTag, IconMapPin, IconLogOut, IconAlert, IconFlame, IconGlobe,
  IconSparkles, IconLink, IconImage, IconSave, IconFocus, IconMinimize2,
  IconExternalLink, IconMail, IconMusic, IconVideo, IconType, IconSliders,
  IconCopy, IconHash, TrendingUp, AtSign, Smile, Frown, ThumbsUp, IconThumbLike,
  Lock, LockIcon, Unlock, Globe2, Star, StarIcon, MessageSquare, Send, IconSend,
  List, Grid3X3, Filter, Palette, Keyboard, Monitor, Smartphone, PhoneIcon,
  Tablet, SunMoon, Languages, Mic, Camera, IconCamera, Download, IconDownload,
  Upload, RefreshCw, IconRefreshCw, RotateCw, AlertCircle, HelpCircle, Menu,
  LayoutGrid, Rows3, Clipboard, Archive, Inbox, Timer, Trophy, Award, BadgeCheck,
  Zap, Users, IconUsers, Users2, UserPlus, UserMinus, Compass, IconCompass,
  Repeat, Quote, Vote, IconVote, BarChart2, CircleUserRound, PanelLeft,
  PanelLeftClose, PanelLeftOpen, ArrowRight, ChevronDown, ChevronLeft,
  IconChevronLeft, ChevronRight, IconChevronRight, Loader2, LoaderCircle,
  ImagePlus, CloudUpload, FileImage, Play, IconPlay, Pause, Volume2, VolumeX,
  WifiOff, ShieldCheck, IconShieldCheck, IconShieldCheckPlain, ShieldAlert,
  Ban, Flag, Hourglass, Radio, BellRing, BellDot, AtSignIcon, IconAtSign,
  Wand2, ExternalLinkIcon, PartyPopper, Brain, HandHeart, Handshake, Laugh,
  Angry, AngryFace, Annoyed, Medal, Crown, Gem, Rocket, Coffee, Sprout,
  KeyRound, Fingerprint, TrashIcon, PencilIcon, HeartHandshake, MessagesSquare,
  SmilePlus, IconDraft, IconCalendar, IconArrowUp, IconArrowDown, IconSort,
  IconMinus, IconEyeSlash, IconCloud, IconFeather, IconUserShield, IconMask,
  IconFolder, IconHand, IconSurprise, IconChevronUp, IconCode, IconBold, IconItalic, IconHeading, IconListUl, IconCheckDouble, IconSeedling, IconFaceSmile,
} = exportsForIcons;
export const IconGithub = makeIcon('IconGithub', faGithub, true);
export const IconInstagram = makeIcon('IconInstagram', faInstagram, true);
export const IconTwitter = makeIcon('IconTwitter', faTwitter, true);
export const IconYoutube = makeIcon('IconYoutube', faYoutube, true);
export const IconSpotify = makeIcon('IconSpotify', faSpotify, true);
export function IconTheme({ dark, ...props }) { const Icon = dark ? IconMoon : IconSun; return <Icon {...props} />; }
export function IconGif(props) {
  return <svg className="ui-icon" width={props.size || 22} height={props.size || 18} viewBox="0 0 24 20" aria-hidden="true" focusable="false"><rect x="1" y="1" width="22" height="18" rx="4" fill="none" stroke="currentColor" strokeWidth="1.6"/><text x="12" y="13.8" textAnchor="middle" fontSize="10" fontWeight="800" fontFamily="sans-serif" fill="currentColor">GIF</text></svg>;
}

// Descriptive aliases share the exact same SVG component.
export const IconArrowRight = ArrowRight;
export const IconBan = Ban;
export const IconChevronDown = ChevronDown;
export const IconKeyboard = Keyboard;
export const IconMenu = Menu;
export const IconPalette = Palette;
export const IconRocket = Rocket;
export const IconSmartphone = Smartphone;
export const IconStar = Star;
export const IconTrophy = Trophy;
export const IconBolt = Zap;

export const IconLock = Lock;
