'use client';

import { useState, useEffect } from 'react';
import { useTheme } from 'next-themes';
import { 
  Moon, 
  Sun, 
  Search, 
  Activity, 
  ShieldAlert, 
  Wallet, 
  RefreshCw, 
  ArrowUpRight, 
  LayoutDashboard, 
  ExternalLink,
  Info,
  ChevronRight,
  User as UserIcon,
  LogOut
} from 'lucide-react';
import AuthModal from './components/AuthModal';
import Cookies from 'js-cookie';
import AiInsights from './components/AiInsights';

export default function Dashboard() {
  const [address, setAddress] = useState('');
  const [portfolio, setPortfolio] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { theme, setTheme } = useTheme();
  
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [user, setUser] = useState<{ email: string } | null>(null);

  const [aiExplanation, setAiExplanation] = useState<string | null>(null);
  const [aiLoading, setAiLoading] = useState(false);

  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
    const storedUser = localStorage.getItem('user');
    const token = Cookies.get('auth_token');
    if (storedUser && token) {
      setUser(JSON.parse(storedUser));
    }
  }, []);

  const handleLogout = () => {
    Cookies.remove('auth_token');
    localStorage.removeItem('user');
    setUser(null);
  };

  const fetchPortfolio = async () => {
    if (!address) return;
    
    if (!user) {
      setIsAuthModalOpen(true);
      return;
    }

    setLoading(true);
    setError('');
    setPortfolio(null);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000); 

    try {
      const token = Cookies.get('auth_token');
      const res = await fetch(`http://localhost:3001/api/portfolio/${address}`, {
        signal: controller.signal,
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      clearTimeout(timeoutId);

      if (!res.ok) throw new Error('Failed to fetch portfolio data');
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      setPortfolio(data);
    } catch (err: any) {
      if (err.name === 'AbortError') {
        setError('Request timed out. The Base network is currently slow.');
      } else {
        setError(err.message);
      }
    } finally {
      setLoading(false);
    }
  };

  const fetchAiExplanation = async (portfolioData: any) => {
    setAiLoading(true);
    setAiExplanation(null);
    try {
      const token = Cookies.get('auth_token');
      const res = await fetch('http://localhost:3001/api/ai/explain', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ portfolioData }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to get AI insights');
      setAiExplanation(data.explanation);
    } catch (err: any) {
      console.error('AI Insight Error:', err);
    } finally {
      setAiLoading(false);
    }
  };

  useEffect(() => {
    if (portfolio) {
      fetchAiExplanation(portfolio);
    }
  }, [portfolio]);

  if (!mounted) return null;

  return (
    <div className="min-h-screen bg-[var(--background)]">
      
      {/* Navigation */}
      <nav className="border-b border-[var(--border)] bg-[var(--card)] sticky top-0 z-40 backdrop-blur-md bg-opacity-80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-[var(--primary)] rounded-lg flex items-center justify-center">
                <Activity className="w-5 h-5 text-[var(--primary-foreground)]" />
              </div>
              <span className="text-xl font-bold tracking-tight text-[var(--foreground)]">
                BaseAnalytics
              </span>
            </div>
            
            <div className="flex items-center gap-6">
              <div className="hidden md:flex items-center gap-6">
                <a href="#" className="text-sm font-semibold text-[var(--primary)]">Dashboard</a>
              </div>
              <div className="h-6 w-px bg-[var(--border)]" />
              
              {user ? (
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--muted)] border border-[var(--border)]">
                    <div className="w-5 h-5 rounded-full bg-[var(--primary)] flex items-center justify-center">
                      <UserIcon className="w-3 h-3 text-[var(--primary-foreground)]" />
                    </div>
                    <span className="text-xs font-bold text-[var(--foreground)] truncate max-w-[120px]">
                      {user.email}
                    </span>
                  </div>
                  <button
                    onClick={handleLogout}
                    className="p-2 rounded-lg hover:bg-red-50 hover:text-red-600 text-[var(--muted-foreground)] transition-colors"
                    title="Sign Out"
                  >
                    <LogOut className="w-5 h-5" />
                  </button>
                </div>
              ) : (
                <button 
                  onClick={() => setIsAuthModalOpen(true)}
                  className="text-sm font-bold bg-[var(--primary)] text-[var(--primary-foreground)] px-4 py-2 rounded-xl hover:opacity-90 transition-opacity"
                >
                  Sign In
                </button>
              )}

              <button
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                className="p-2 rounded-lg hover:bg-[var(--muted)] transition-colors text-[var(--muted-foreground)]"
              >
                {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </button>
            </div>
          </div>
        </div>
      </nav>

      <AuthModal 
        isOpen={isAuthModalOpen} 
        onClose={() => setIsAuthModalOpen(false)} 
        onSuccess={setUser} 
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        
        {/* Hero Section */}
        <div className="mb-16">
          <h1 className="text-5xl font-black tracking-tight text-[var(--foreground)] mb-6 leading-tight">
            Base Portfolio <span className="text-[var(--primary)]">Intelligence</span>
          </h1>
          <p className="text-xl text-[var(--muted-foreground)] mb-10 max-w-2xl leading-relaxed">
            Precision analytics for the Base ecosystem. Monitor your DeFi performance, risk exposures, and protocol health with institutional-grade clarity and real-time insights.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 p-2 bg-[var(--card)] border border-[var(--border)] rounded-2xl shadow-sm">
            <div className="flex-1 relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <Search className="h-4 w-4 text-[var(--muted-foreground)]" />
              </div>
              <input 
                type="text"
                placeholder="Enter wallet address (0x...)"
                value={address}
                onChange={e => setAddress(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && fetchPortfolio()}
                className="premium-input bg-transparent border-none focus:ring-0 h-14 pl-10 w-full"
              />
            </div>
            <button 
              onClick={fetchPortfolio}
              disabled={loading || !address}
              className="premium-button h-14 px-8"
            >
              {loading && <RefreshCw className="animate-spin mr-2 h-4 w-4" />}
              {loading ? 'Analyzing...' : 'Analyze Wallet'}
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-8 p-4 rounded-xl bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 flex items-center gap-3">
            <ShieldAlert className="w-5 h-5" />
            <span className="text-sm font-medium">{error}</span>
          </div>
        )}

        {portfolio ? (
          <div className="space-y-12 animate-in fade-in duration-500">
            
            {/* Header Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="premium-card p-8 col-span-1 md:col-span-2">
                <p className="text-sm font-black text-[var(--muted-foreground)] uppercase tracking-widest mb-2">Total Net Worth</p>
                <div className="flex items-baseline gap-2">
                  <span className="text-6xl font-black text-[var(--foreground)] tracking-tighter">
                    ${portfolio.totalValueUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="mt-6 flex items-center gap-2 text-emerald-500 font-black text-xs uppercase tracking-widest">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  Live On-Chain Data
                </div>
              </div>

              <div className="premium-card p-8 flex flex-col justify-between">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="font-black text-xs text-[var(--muted-foreground)] uppercase tracking-widest">Safety Score</h3>
                  <Info className="w-4 h-4 text-[var(--muted-foreground)]" />
                </div>
                <div>
                  <div className="flex items-end justify-between mb-3">
                    <span className="text-5xl font-black text-[var(--primary)] tracking-tighter">
                      {portfolio.accountMetrics.safetyScore}
                    </span>
                    <span className={`text-xs font-black uppercase tracking-widest ${
                      portfolio.accountMetrics.safetyScore < 40 ? 'text-red-500' : 
                      portfolio.accountMetrics.safetyScore < 75 ? 'text-amber-500' : 
                      'text-emerald-500'
                    }`}>
                      {portfolio.accountMetrics.riskLevel} Risk
                    </span>
                  </div>
                  <div className="h-3 w-full bg-[var(--muted)]/50 rounded-full overflow-hidden">
                    <div 
                      className={`h-full transition-all duration-1000 ${
                        portfolio.accountMetrics.safetyScore < 40 ? 'bg-red-500' : 
                        portfolio.accountMetrics.safetyScore < 75 ? 'bg-amber-500' : 
                        'bg-[var(--primary)]'
                      }`}
                      style={{ width: `${portfolio.accountMetrics.safetyScore}%` }} 
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Main Content Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Left Column: Positions */}
              <div className="lg:col-span-2 space-y-6">
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-2xl font-black text-[var(--foreground)] tracking-tight flex items-center gap-3">
                    <LayoutDashboard className="w-6 h-6 text-[var(--primary)]" />
                    Active Positions
                  </h3>
                  <div className="flex items-center gap-2 text-[10px] font-black text-[var(--muted-foreground)] uppercase tracking-widest bg-[var(--muted)] px-3 py-1 rounded-full border border-[var(--border)]">
                    <Activity className="w-3 h-3 text-[var(--primary)]" />
                    {portfolio.positions.length} Protocols
                  </div>
                </div>

                <div className="space-y-8">
                  {portfolio.positions.length === 0 ? (
                    <div className="premium-card p-16 text-center border-dashed">
                      <p className="text-[var(--muted-foreground)] font-bold">No active protocol positions found.</p>
                    </div>
                  ) : (
                    Object.entries(
                      portfolio.positions.reduce((acc: any, pos: any) => {
                        if (!acc[pos.protocolName]) acc[pos.protocolName] = [];
                        acc[pos.protocolName].push(pos);
                        return acc;
                      }, {})
                    ).map(([protocolName, positions]: [string, any], pIdx: number) => (
                      <div key={pIdx} className="space-y-4">
                        <div className="flex items-center gap-3 px-1">
                          <div className={`w-2 h-6 rounded-full ${
                             protocolName.includes('Aerodrome') ? 'bg-blue-500' :
                             protocolName.includes('Aave') ? 'bg-purple-500' :
                             protocolName.includes('Morpho') ? 'bg-cyan-500' :
                             'bg-[var(--primary)]'
                          }`} />
                          <h4 className="text-lg font-black text-[var(--foreground)] tracking-tight uppercase">
                            {protocolName}
                          </h4>
                        </div>
                        
                        <div className="grid grid-cols-1 gap-4">
                          {positions.map((pos: any, idx: number) => (
                            <div key={idx} className="premium-card p-6 hover:border-[var(--primary)]/50 transition-all hover:translate-x-1 border-l-4 border-l-[var(--primary)] group">
                              <div className="flex justify-between items-start mb-6">
                                <div>
                                  <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-widest mb-2 ${
                                    pos.type === 'Borrowing' ? 'bg-red-100 text-red-600 dark:bg-red-900/30' :
                                    pos.type === 'Lending' ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30' :
                                    'bg-blue-100 text-blue-600 dark:bg-blue-900/30'
                                  }`}>
                                    {pos.type}
                                  </span>
                                </div>
                                <div className="text-right">
                                  <p className="text-2xl font-black text-[var(--foreground)] tracking-tight">
                                    ${pos.valueUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                                  </p>
                                </div>
                              </div>
                              
                              <div className="flex flex-wrap gap-2 mb-6">
                                {pos.assets.map((asset: any, aIdx: number) => (
                                  <div key={aIdx} className="flex items-center gap-2 bg-[var(--muted)]/50 px-3 py-1.5 rounded-lg border border-[var(--border)] group-hover:bg-[var(--primary)]/5 transition-colors">
                                    <span className="text-xs font-black text-[var(--foreground)]">{asset.symbol}</span>
                                    <span className="text-[10px] font-bold text-[var(--muted-foreground)]">{asset.amount}</span>
                                  </div>
                                ))}
                              </div>
      
                              {pos.riskIndicators && pos.riskIndicators.length > 0 && (
                                <div className="pt-4 border-t border-[var(--border)] border-dashed flex flex-wrap gap-4">
                                  {pos.riskIndicators.map((risk: any, rIdx: number) => (
                                    <div key={rIdx} className="flex items-center gap-1.5">
                                      <ShieldAlert className={`w-3.5 h-3.5 ${risk.level === 'warning' ? 'text-amber-500' : 'text-emerald-500'}`} />
                                      <span className="text-[10px] font-black text-[var(--muted-foreground)] uppercase tracking-widest">
                                        {risk.label}: <span className={risk.level === 'warning' ? 'text-amber-500' : 'text-emerald-500'}>{risk.value}</span>
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Right Column: AI Insights */}
              <div className="lg:col-span-1">
                <div className="sticky top-24">
                  <AiInsights explanation={aiExplanation} loading={aiLoading} />
                </div>

                {/* Top Yield Opportunities */}
                {portfolio.yieldOpportunities && (
                  <div className="space-y-6 pt-8">
                    <h3 className="text-2xl font-black text-[var(--foreground)] tracking-tight flex items-center gap-3">
                      <ArrowUpRight className="w-6 h-6 text-emerald-500" />
                      Yield Opportunities
                    </h3>
                    <div className="grid grid-cols-1 gap-4">
                      {portfolio.yieldOpportunities.map((opportunity: any, idx: number) => (
                        <div key={idx} className="premium-card p-6 flex justify-between items-center group hover:bg-[var(--primary)]/5 transition-colors">
                          <div className="flex items-center gap-4">
                            <div className="w-10 h-10 rounded-full bg-[var(--muted)] flex items-center justify-center font-black text-[var(--primary)] text-xs">
                              {opportunity.project.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <h4 className="font-black text-sm">{opportunity.symbol}</h4>
                              <p className="text-[10px] font-bold text-[var(--muted-foreground)] uppercase tracking-widest">{opportunity.project}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="text-xl font-black text-emerald-500">{opportunity.apy.toFixed(2)}% APY</p>
                            <p className="text-[10px] font-bold text-[var(--muted-foreground)] uppercase tracking-widest">TVL: ${(opportunity.tvlUsd / 1e6).toFixed(2)}M</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 opacity-40 grayscale blur-[2px] pointer-events-none">
            <div className="premium-card p-12 h-64 bg-[var(--muted)]/50" />
            <div className="premium-card p-12 h-64 bg-[var(--muted)]/50" />
            <div className="premium-card p-12 h-64 bg-[var(--muted)]/50" />
          </div>
        )}
      </main>

      <footer className="mt-24 border-t border-[var(--border)] py-12 bg-[var(--card)]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-[var(--muted-foreground)]" />
            <span className="text-sm font-bold text-[var(--muted-foreground)]">BaseAnalytics</span>
          </div>
          <div className="flex gap-8 text-[var(--muted-foreground)] text-xs font-medium">
            <a href="#" className="hover:text-[var(--primary)]">API</a>
            <a href="#" className="hover:text-[var(--primary)]">Docs</a>
            <a href="#" className="hover:text-[var(--primary)]">Github</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
