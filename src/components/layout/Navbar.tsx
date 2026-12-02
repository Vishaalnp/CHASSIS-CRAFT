import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, Globe, LogOut, Menu, User, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { dashboardPathForRole, useAuth } from '../../context/AuthContext';
import { NotificationBell } from '../ui/NotificationBell';
import { cn } from '../../lib/format';

export function Navbar({ transparentOverHero = false }: { transparentOverHero?: boolean }) {
  const { user, logout } = useAuth();
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();

  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [avatarMenuOpen, setAvatarMenuOpen] = useState(false);

  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);

  const dashboardHref = user ? dashboardPathForRole(user.role) : '/dashboard/customer';

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 24);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Esc closes mobile drawer + focus trap inside mobile drawer
  useEffect(() => {
    if (!mobileOpen) return;
    const drawerEl = drawerRef.current;
    const focusable = drawerEl?.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), select, input'
    );
    const firstEl = focusable?.[0];
    const lastEl = focusable?.[focusable.length - 1];
    firstEl?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
        menuButtonRef.current?.focus();
      } else if (e.key === 'Tab' && firstEl && lastEl) {
        if (e.shiftKey && document.activeElement === firstEl) {
          e.preventDefault();
          lastEl.focus();
        } else if (!e.shiftKey && document.activeElement === lastEl) {
          e.preventDefault();
          firstEl.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileOpen]);

  const isTransparent = transparentOverHero && !scrolled;

  const navLinks = [
    { label: t('navHome'), to: '/' },
    { label: t('navChassis'), to: '/chassis' },
    { label: t('navManufacturers'), to: '/manufacturers' },
    { label: t('navCompare'), to: '/compare' },
    { label: t('navBusDesigns'), to: '/bus-designs' },
    { label: t('navLorryDesigns'), to: '/lorry-designs' },
    { label: t('nav3dStudio'), to: '/3d-studio' },
    { label: t('navBudget'), to: '/budget-planner' },
    { label: t('navHowItWorks'), to: '/how-it-works' },
    { label: t('navReviews'), to: '/reviews' },
    { label: t('navContact'), to: '/contact' },
  ];

  const toggleLanguage = () => {
    i18n.changeLanguage(i18n.language === 'en' ? 'ta' : 'en');
  };

  return (
    <>
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:px-4 focus:py-2 focus:rounded-lg focus:bg-[#F28C28] focus:text-[#142B45] focus:font-semibold focus:text-xs"
      >
        Skip to content
      </a>

      <header
        className={cn(
          'z-40 transition-all duration-200',
          transparentOverHero ? 'fixed top-0 left-0 right-0' : 'sticky top-0',
          isTransparent
            ? 'bg-transparent text-white border-b border-white/15'
            : 'bg-white/95 backdrop-blur-md text-[#142B45] border-b border-slate-200 shadow-sm'
        )}
      >
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 xl:gap-6">
          {/* Zone 1: Brand Wordmark */}
          <Link
            to="/"
            className={cn(
              'font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28C28] rounded',
              isTransparent ? 'text-white' : 'text-[#142B45]'
            )}
          >
            CHASSISCRAFT
          </Link>

          {/* Zone 2: Primary Links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden xl:flex items-center gap-2.5 text-xs font-medium"
          >
            {navLinks.map((item) => {
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={cn(
                    'whitespace-nowrap shrink-0 py-1 px-1.5 rounded transition-colors hover:underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#142B45]',
                    active
                      ? isTransparent
                        ? 'text-[#F28C28] font-semibold underline underline-offset-4'
                        : 'text-[#142B45] bg-[#F28C28]/20 font-bold'
                      : isTransparent
                        ? 'text-white/90 hover:text-white'
                        : 'text-[#142B45]/75 hover:text-[#142B45]'
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Zone 3: Language Switch + Auth/Avatar + Primary Action */}
          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={toggleLanguage}
              aria-label="Switch language between English and Tamil"
              className={cn(
                'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28C28]',
                isTransparent
                  ? 'border-white/25 text-white hover:bg-white/10'
                  : 'border-slate-300 text-[#142B45] hover:border-[#142B45] bg-white'
              )}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{i18n.language === 'ta' ? 'தமிழ்' : 'EN'}</span>
            </button>

            {user ? (
              <div className="flex items-center gap-2">
                <NotificationBell dark={isTransparent} />
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setAvatarMenuOpen((v) => !v)}
                    aria-expanded={avatarMenuOpen}
                    aria-haspopup="menu"
                    className={cn(
                      'inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0',
                      isTransparent
                        ? 'border-white/25 text-white hover:bg-white/10'
                        : 'border-slate-300 text-[#142B45] hover:bg-[#F5F7FA]'
                    )}
                  >
                    <User className={cn('w-3.5 h-3.5', isTransparent ? 'text-[#F28C28]' : 'text-[#142B45]')} />
                    <span className="max-w-[95px] truncate">{user.fullName.split(' ')[0]}</span>
                    <ChevronDown className="w-3.5 h-3.5" />
                  </button>
                  {avatarMenuOpen && (
                    <div
                      role="menu"
                      className="absolute right-0 mt-2 w-48 bg-white text-[#142B45] border border-slate-200 rounded-xl shadow-lg py-1.5 z-50"
                    >
                      <Link
                        to={dashboardHref}
                        onClick={() => setAvatarMenuOpen(false)}
                        className="block px-4 py-2 text-xs font-semibold hover:bg-[#F5F7FA]"
                      >
                        Open {user.role.toLowerCase()} portal
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setAvatarMenuOpen(false);
                          logout();
                          navigate('/');
                        }}
                        className="w-full text-left px-4 py-2 text-xs text-red-700 hover:bg-red-50 flex items-center gap-2 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <Link
                to="/login"
                className={cn(
                  'px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0',
                  isTransparent
                    ? 'text-white hover:bg-white/10'
                    : 'text-[#142B45] hover:bg-[#F5F7FA]'
                )}
              >
                {t('navLogin')}
              </Link>
            )}

            <Link
              to={user ? dashboardHref : '/register'}
              className={cn(
                'px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2',
                isTransparent
                  ? 'bg-[#F28C28] text-[#142B45] hover:bg-[#E07C1B] focus-visible:ring-white'
                  : 'bg-[#F28C28] text-[#142B45] hover:bg-[#E07C1B] focus-visible:ring-[#142B45]'
              )}
            >
              {t('ctaStart')}
            </Link>
          </div>

          {/* Mobile Menu Trigger */}
          <div className="flex xl:hidden items-center gap-2">
            {user && <NotificationBell dark={isTransparent} />}
            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={mobileOpen}
              className={cn(
                'p-2 rounded-lg cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F28C28]',
                isTransparent ? 'text-white hover:bg-white/10' : 'text-[#142B45] hover:bg-[#F5F7FA]'
              )}
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Slide-in Focus-Trapped Mobile Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#0E2035]/65 backdrop-blur-xs"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setMobileOpen(false);
              menuButtonRef.current?.focus();
            }
          }}
        >
          <div
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Mobile Navigation"
            className="w-full max-w-xs bg-[#142B45] text-white h-full p-6 flex flex-col justify-between overflow-y-auto shadow-2xl border-l border-white/15"
          >
            <div className="space-y-6">
              <div className="flex items-center justify-between border-b border-white/15 pb-4">
                <span className="font-display text-lg font-bold tracking-tight text-white">CHASSISCRAFT</span>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    menuButtonRef.current?.focus();
                  }}
                  aria-label="Close navigation menu"
                  className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <nav className="space-y-1">
                {navLinks.map((item) => (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className="block px-3 py-2.5 rounded-lg text-sm font-medium text-slate-200 hover:bg-white/10 hover:text-white"
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
            </div>

            <div className="space-y-3 pt-6 border-t border-white/15">
              <button
                type="button"
                onClick={toggleLanguage}
                className="w-full px-4 py-2.5 rounded-lg border border-white/25 text-xs font-medium text-slate-200 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Globe className="w-4 h-4" />
                <span>Language: {i18n.language === 'ta' ? 'தமிழ் (Beta)' : 'English (IN)'}</span>
              </button>

              {user ? (
                <>
                  <Link
                    to={dashboardHref}
                    onClick={() => setMobileOpen(false)}
                    className="block w-full text-center px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#F28C28] text-[#142B45]"
                  >
                    Open Portal ({user.fullName.split(' ')[0]})
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      setMobileOpen(false);
                      navigate('/');
                    }}
                    className="w-full px-4 py-2 text-xs text-slate-300 hover:text-white cursor-pointer"
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="text-center px-4 py-2.5 text-xs font-semibold rounded-lg border border-white/25 text-white"
                  >
                    Login
                  </Link>
                  <Link
                    to="/register"
                    onClick={() => setMobileOpen(false)}
                    className="text-center px-4 py-2.5 text-xs font-semibold rounded-lg bg-[#F28C28] text-[#142B45]"
                  >
                    Start Building
                  </Link>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
