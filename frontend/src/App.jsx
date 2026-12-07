import React, { useState, useEffect, useRef } from 'react';
import { TriangleAlert, Bug, ShieldAlert, Code2, Waypoints, Terminal, Zap, RotateCcw, Search, Cpu, GitBranch, Menu, X } from 'lucide-react';
import WorkflowDiagram from './WorkflowDiagram';
import './index.css';

const CodeSnippet = ({ context }) => {
  if (!context || !context.lines || context.lines.length === 0) {
    return <div className="finding-meta" style={{ marginTop: '10px', color: 'var(--color-gray)' }}>&gt; Source code unavailable</div>;
  }
  
  return (
    <div className="code-snippet-container">
      {context.lines.map((line) => (
        <div key={line.number} className={`code-line ${line.highlight ? 'highlight' : ''}`}>
          <div className="code-line-number">{line.number}</div>
          <div className="code-line-content">{line.code}</div>
        </div>
      ))}
    </div>
  );
};

const FindingCard = ({ finding, isSecurity }) => {
  const isSyntax = finding.category === 'syntax' || (finding.message && finding.message.includes('SyntaxError'));
  const isSecret = finding.test_id === 'SECRET_LEAK';
  const isBug = finding.category === 'bug';
  
  let categoryLabel = isSecurity ? 'SECURITY' : (finding.category ? finding.category.toUpperCase() : 'CODE ISSUE');
  if (isSyntax) categoryLabel = 'SYNTAX ERROR';
  if (isSecret) categoryLabel = 'SECRET LEAK';
  if (isBug) categoryLabel = 'RUNTIME BUG';

  const title = isSecurity ? finding.issue : finding.message;
  const severity = (finding.severity || 'MEDIUM').toLowerCase();
  const isCritical = severity === 'critical';
  
  return (
    <div className={`finding-card ${isCritical ? 'critical-glow-card' : ''}`}>
      <div className="finding-card-header">
        <div className="finding-title-group">
          <div className={`finding-category tag-${finding.category || (isSecurity ? 'security' : 'quality')}`}>
            {isSecurity || isSecret ? (
              <ShieldAlert size={11} style={{ marginRight: '4px', verticalAlign: 'middle' }} />
            ) : isSyntax ? (
              <TriangleAlert size={11} style={{ marginRight: '4px', verticalAlign: 'middle', color: 'var(--color-crimson, #ff0055)' }} />
            ) : (
              <Bug size={11} style={{ marginRight: '4px', verticalAlign: 'middle' }} />
            )}
            {categoryLabel}
          </div>
          <div className="finding-title">{title}</div>
        </div>
        <div className={`finding-badge retro-font ${severity} ${isCritical ? 'badge-critical-pulse' : ''}`}>
          {severity.toUpperCase()}
        </div>
      </div>
      
      <div className="finding-meta">
        <div className="finding-meta-item">
          <Code2 size={12} style={{ marginRight: '4px', verticalAlign: 'middle' }} />
          {finding.file}
        </div>
        {finding.line && (
          <div className="finding-meta-item">
            LINE {finding.line}
          </div>
        )}
        {finding.test_id && (
          <div className="finding-meta-item test-id-badge">
            RULE: {finding.test_id}
          </div>
        )}
      </div>
      
      {finding.suggestion && (
        <div className="finding-desc">
          <span style={{ color: 'var(--color-cyan)', fontWeight: 'bold' }}>Suggestion:</span> {finding.suggestion}
        </div>
      )}
      
      <CodeSnippet context={finding.code_context} />
    </div>
  );
};

function App() {
  const [repoUrl, setRepoUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [filterTab, setFilterTab] = useState('ALL'); // 'ALL' | 'CRITICAL' | 'SECURITY' | 'QUALITY'
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [scanCount, setScanCount] = useState(0);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const searchInputRef = useRef(null);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 300) {
        setShowScrollTop(true);
      } else {
        setShowScrollTop(false);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
      const tag = event.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || event.target?.isContentEditable) return;
      event.preventDefault();
      if (searchInputRef.current) {
        searchInputRef.current.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const scrollToFindings = () => {
    setMobileMenuOpen(false);
    const el = document.getElementById('findings-section');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const getRepoSlug = (url) => {
    if (!url) return '';
    const match = url.trim().match(/github\.com\/([^/\s]+\/[^/\s#?]+)/i);
    if (match && match[1]) {
      return match[1].replace(/\.git$/i, '');
    }
    return '';
  };

  const repoSlug = getRepoSlug(repoUrl);

  const focusScanner = () => {
    setMobileMenuOpen(false);
    scrollToTop();
    setTimeout(() => {
      if (searchInputRef.current) {
        searchInputRef.current.focus();
      }
    }, 150);
  };

  const loadDemoRepo = () => {
    setMobileMenuOpen(false);
    setRepoUrl('https://github.com/pallets/flask');
    setError(null);
    focusScanner();
  };

  const handleReset = () => {
    setMobileMenuOpen(false);
    setRepoUrl('');
    setResult(null);
    setError(null);
    setFilterTab('ALL');
    focusScanner();
  };

  const handleAnalyze = async () => {
    if (!repoUrl) return;
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const response = await fetch('http://127.0.0.1:8000/analyze', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ repo_url: repoUrl }),
      });

      if (!response.ok) {
        let errMessage = 'Analysis failed';
        try {
          const errData = await response.json();
          if (errData.detail) errMessage = errData.detail;
        } catch (e) { }
        throw new Error(errMessage);
      }

      const data = await response.json();
      setResult(data);
      setScanCount((prev) => prev + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app-container">
      <header className="top-bar">
        <button
          type="button"
          className="top-bar-left brand-home-btn"
          onClick={scrollToTop}
          aria-label="RepoLens Home"
        >
          <div className="logo-icon">
            <Terminal size={15} strokeWidth={2.5} />
          </div>
          <span className="brand-text">
            <span className="brand-title-row">
              REPOLENS <span className="brand-version">v2.0</span>
            </span>
            <span className="brand-subtext">ARCADE SECURITY SCANNER</span>
          </span>
        </button>
        <div className="top-bar-center">
          <div className={`system-status-pill retro-font ${loading ? 'scanning' : error ? 'error' : result ? 'complete' : 'ready'}`}>
            <span className="status-led" />
            <span className="status-text">
              {loading ? 'SCANNING REPO...' : error ? 'SCAN ERROR' : result ? 'SCAN COMPLETE' : 'SYSTEM READY'}
            </span>
          </div>
          {repoSlug && (
            <div className="repo-target-chip" title={repoUrl}>
              <GitBranch size={11} />
              <span>{repoSlug}</span>
            </div>
          )}
          <div className="nav-buttons">
            <button
              type="button"
              className="nav-btn"
              onClick={focusScanner}
              title="Focus Repository Input (Press /)"
            >
              <Search size={11} />
              <span>SCAN</span>
              <kbd className="nav-kbd">/</kbd>
            </button>
            <button
              type="button"
              className="nav-btn nav-btn-demo"
              onClick={loadDemoRepo}
              disabled={loading}
              title="Fill Demo Repository URL"
            >
              <Zap size={11} />
              <span>DEMO</span>
            </button>
            {result && (
              <button
                type="button"
                className="nav-btn nav-btn-findings"
                onClick={scrollToFindings}
                title="Jump to Findings"
              >
                <Bug size={11} />
                <span>FINDINGS ({result.issues.length + result.security.length})</span>
              </button>
            )}
            {(result || error || repoUrl) && (
              <button
                type="button"
                className="nav-btn nav-btn-reset"
                onClick={handleReset}
                disabled={loading}
                title="Reset Scanner"
              >
                <RotateCcw size={11} />
                <span>CLEAR</span>
              </button>
            )}
          </div>
        </div>
        <div className="top-bar-right">
          <div className="hud-stats">
            <span className="hud-stat-label">SCANS: {scanCount}</span>
            <span className="user-label">OP-999_</span>
          </div>
          <div className="avatar" aria-hidden="true">
            <Cpu size={14} />
          </div>
          <button
            type="button"
            className="mobile-menu-toggle"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X size={16} /> : <Menu size={16} />}
          </button>
        </div>
        {loading && <div className="top-bar-progress" aria-hidden="true" />}
      </header>

      {mobileMenuOpen && (
        <div className="mobile-nav-drawer">
          <div className="mobile-drawer-row">
            <div className={`system-status-pill retro-font ${loading ? 'scanning' : error ? 'error' : result ? 'complete' : 'ready'}`}>
              <span className="status-led" />
              <span className="status-text">
                {loading ? 'SCANNING REPO...' : error ? 'SCAN ERROR' : result ? 'SCAN COMPLETE' : 'SYSTEM READY'}
              </span>
            </div>
            {repoSlug && (
              <div className="repo-target-chip" title={repoUrl}>
                <GitBranch size={11} />
                <span>{repoSlug}</span>
              </div>
            )}
          </div>
          <div className="mobile-drawer-actions">
            <button type="button" className="nav-btn" onClick={focusScanner}>
              <Search size={12} />
              <span>SCAN</span>
            </button>
            <button type="button" className="nav-btn nav-btn-demo" onClick={loadDemoRepo} disabled={loading}>
              <Zap size={12} />
              <span>DEMO</span>
            </button>
            {result && (
              <button type="button" className="nav-btn nav-btn-findings" onClick={scrollToFindings}>
                <Bug size={12} />
                <span>FINDINGS ({result.issues.length + result.security.length})</span>
              </button>
            )}
            {(result || error || repoUrl) && (
              <button type="button" className="nav-btn nav-btn-reset" onClick={handleReset} disabled={loading}>
                <RotateCcw size={12} />
                <span>CLEAR</span>
              </button>
            )}
          </div>
        </div>
      )}

      <main className="main-content">
        <div className="title-area">
          <h1 className="main-title">
            <span className="text-cyan">REPO</span>
            <span className="text-magenta">LENS</span>
          </h1>
          <div className="subtitle blink">INSERT REPO LINK TO SCAN REPOSITORY</div>
        </div>

        <div className="search-container">
          <input
            ref={searchInputRef}
            type="text"
            className="search-input"
            placeholder="Enter GitHub Repository URL..."
            value={repoUrl}
            onChange={(e) => setRepoUrl(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAnalyze()}
            disabled={loading}
          />
          <button className="search-btn glitch-hover" onClick={handleAnalyze} disabled={loading}>
            {loading ? 'ANALYZING...' : 'ANALYZE'}
          </button>
        </div>

        {error && <div className="error-message blink">ERROR: {error}</div>}

        {result && (
          <div className="dashboard-container">
            {/* Warning Cards */}
            {(() => {
              const criticalCount = result.issues.filter(i => i.severity === 'CRITICAL' || i.category === 'syntax' || i.category === 'bug').length;
              const qualityCount = result.issues.filter(i => i.category === 'quality' || i.category === 'complexity' || i.category === 'performance').length;
              const securityCount = result.security.length;

              return (
                <div className="panel">
                  <div className="warning-cards">
                    <div className="warning-card warning-card-critical">
                      <TriangleAlert className="warning-icon critical-icon" />
                      <div className="warning-text retro-font">CRITICAL BUGS & SYNTAX</div>
                      <div className="warning-number retro-font critical-number">{criticalCount}</div>
                      <div className="warning-border critical-border"></div>
                    </div>
                    <div className="warning-card warning-card-security">
                      <ShieldAlert className="warning-icon security-icon" />
                      <div className="warning-text retro-font">SECURITY & SECRETS</div>
                      <div className="warning-number retro-font">{securityCount}</div>
                      <div className="warning-border"></div>
                    </div>
                    <div className="warning-card warning-card-quality">
                      <Bug className="warning-icon quality-icon" />
                      <div className="warning-text retro-font">CODE QUALITY & SMELLS</div>
                      <div className="warning-number retro-font">{qualityCount}</div>
                      <div className="warning-border"></div>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* AI Summary (if any) */}
            {result.ai_summary && (
              <div className="panel">
                <div className="log-header">
                  <div className="log-title retro-font">AI SUMMARY</div>
                </div>
                <div className="log-text" style={{ whiteSpace: 'pre-wrap', fontSize: '1rem', lineHeight: '1.4', color: 'var(--color-gray)' }}>
                  {result.ai_summary}
                </div>
              </div>
            )}

            {/* Workflow Diagram */}
            {result.diagram && (
              <div className="panel" style={{ marginTop: '20px' }}>
                <div className="log-header">
                  <div className="log-title retro-font" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Waypoints size={16} /> WORKFLOW DIAGRAM
                  </div>
                </div>
                <WorkflowDiagram diagramData={result.diagram} />
              </div>
            )}

            {/* Findings Section with Filter Tabs */}
            {(() => {
              const criticalIssuesCount = result.issues.filter(i => i.severity === 'CRITICAL' || i.category === 'syntax' || i.category === 'bug').length +
                result.security.filter(s => s.severity === 'CRITICAL').length;
              const qualityCount = result.issues.filter(i => i.category === 'quality' || i.category === 'complexity' || i.category === 'performance').length;

              const filteredIssues = result.issues.filter(issue => {
                if (filterTab === 'ALL') return true;
                if (filterTab === 'CRITICAL') return issue.severity === 'CRITICAL' || issue.category === 'syntax' || issue.category === 'bug';
                if (filterTab === 'QUALITY') return issue.category === 'quality' || issue.category === 'complexity' || issue.category === 'performance';
                if (filterTab === 'SECURITY') return issue.category === 'security';
                return true;
              });

              const filteredSecurity = result.security.filter(sec => {
                if (filterTab === 'ALL' || filterTab === 'SECURITY') return true;
                if (filterTab === 'CRITICAL') return sec.severity === 'CRITICAL';
                return false;
              });

              return (
                <div id="findings-section" className="findings-section">
                  <div className="filter-tabs-container">
                    <button
                      className={`filter-tab retro-font ${filterTab === 'ALL' ? 'active' : ''}`}
                      onClick={() => setFilterTab('ALL')}
                    >
                      ALL ({result.issues.length + result.security.length})
                    </button>
                    <button
                      className={`filter-tab retro-font critical-tab ${filterTab === 'CRITICAL' ? 'active' : ''}`}
                      onClick={() => setFilterTab('CRITICAL')}
                    >
                      🔥 CRITICAL BUGS & SYNTAX ({criticalIssuesCount})
                    </button>
                    <button
                      className={`filter-tab retro-font security-tab ${filterTab === 'SECURITY' ? 'active' : ''}`}
                      onClick={() => setFilterTab('SECURITY')}
                    >
                      🛡️ SECURITY & SECRETS ({result.security.length})
                    </button>
                    <button
                      className={`filter-tab retro-font quality-tab ${filterTab === 'QUALITY' ? 'active' : ''}`}
                      onClick={() => setFilterTab('QUALITY')}
                    >
                      ✨ CODE QUALITY ({qualityCount})
                    </button>
                  </div>

                  {filteredIssues.length > 0 && (
                    <>
                      <div className="log-header" style={{ marginTop: '20px' }}>
                        <div className="log-title retro-font" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <Bug size={16} /> CODE FINDINGS ({filteredIssues.length})
                        </div>
                      </div>
                      <div className="findings-grid">
                        {filteredIssues.map((issue, idx) => (
                          <FindingCard key={`issue-${idx}`} finding={issue} isSecurity={false} />
                        ))}
                      </div>
                    </>
                  )}

                  {filteredSecurity.length > 0 && (
                    <>
                      <div className="log-header" style={{ marginTop: '20px' }}>
                        <div className="log-title retro-font" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <ShieldAlert size={16} /> SECURITY & SECRETS ({filteredSecurity.length})
                        </div>
                      </div>
                      <div className="findings-grid">
                        {filteredSecurity.map((sec, idx) => (
                          <FindingCard key={`sec-${idx}`} finding={sec} isSecurity={true} />
                        ))}
                      </div>
                    </>
                  )}

                  {filteredIssues.length === 0 && filteredSecurity.length === 0 && (
                    <div className="panel" style={{ marginTop: '20px', textAlign: 'center', padding: '30px' }}>
                      <div className="retro-font" style={{ color: 'var(--color-cyan)', fontSize: '1.1rem' }}>
                        NO FINDINGS IN THIS CATEGORY
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

          </div>
        )}
      </main>

      <footer className="footer retro-font">
        <div>&copy; 2026 REPOLENS</div>
        <div className="blink">PRESS START TO CONTINUE </div>
      </footer>

      {showScrollTop && (
        <button
          className="scroll-top-btn retro-font"
          onClick={scrollToTop}
          aria-label="Scroll to top"
        >
          ▲ TOP
        </button>
      )}
    </div>
  );
}

export default App;
