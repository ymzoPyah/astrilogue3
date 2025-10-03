import React from 'react';
import { SidebarType, View } from '../../types';
import DropdownMenu from '../ui/DropdownMenu';

interface HeaderProps {
    showBackButton: boolean;
    onBack: () => void;
    dryRun: boolean;
    killSwitch: boolean;
    onToggleSidebar: (type: SidebarType) => void;
    onToggleKillSwitch: () => void;
    onNavigate: (view: View) => void;
    onOpenHelp: () => void;
}

const Header: React.FC<HeaderProps> = ({ showBackButton, onBack, dryRun, killSwitch, onToggleSidebar, onToggleKillSwitch, onNavigate, onOpenHelp }) => {
    return (
        <header className="sticky top-0 z-50 px-4 sm:px-8 py-4 bg-black/80 backdrop-blur-lg border-b border-purple-500/30 flex flex-wrap justify-between items-center gap-4 shadow-2xl shadow-black">
            <div className="flex items-center gap-4 flex-shrink-0">
                {showBackButton && <button className="btn-secondary" onClick={onBack} title="Go back" aria-label="Go back to previous screen">← Back</button>}
                <div className="text-2xl font-black tracking-widest bg-gradient-to-r from-purple-500 via-pink-500 to-cyan-500 text-transparent bg-clip-text" style={{ textShadow: '0 0 30px rgba(168, 85, 247, 0.5)' }}>ASTRILOGUE</div>
                {dryRun && <span className="badge-yellow hidden sm:inline">DRY RUN</span>}
                {killSwitch && <span className="badge-red hidden sm:inline">KILL SWITCH</span>}
            </div>
            <div className="flex gap-3 flex-wrap justify-end items-center">
                {/* Desktop Navigation */}
                <div className="hidden md:flex gap-3 flex-wrap">
                    <button className="btn-secondary" onClick={() => onNavigate(View.Profile)} title="View Profile" aria-label="View Profile">👤 Profile</button>
                    <button className="btn-secondary" onClick={() => onNavigate(View.Analytics)} title="View Analytics" aria-label="View Analytics Dashboard">📊 Analytics</button>
                    <button className="btn-secondary" onClick={() => onNavigate(View.LoreBook)} title="View Lore Book" aria-label="View Lore Book">📖 Lore Book</button>
                    <button className="btn-secondary" onClick={() => onNavigate(View.RelationshipVisualizer)} title="View Lore Web" aria-label="View Character Relationship Web">🕸️ Lore Web</button>
                    <button className="btn-secondary" onClick={() => onToggleSidebar('history')} title="Open History Panel" aria-label="Open Conversation History Panel">📚 History</button>
                </div>

                {/* Mobile Navigation Dropdown */}
                <div className="md:hidden">
                    <DropdownMenu trigger={<button className="btn-secondary">Navigate...</button>}>
                        <button className="dropdown-item" onClick={() => onNavigate(View.Profile)}>👤 Profile</button>
                        <button className="dropdown-item" onClick={() => onNavigate(View.Analytics)}>📊 Analytics</button>
                        <button className="dropdown-item" onClick={() => onNavigate(View.LoreBook)}>📖 Lore Book</button>
                        <button className="dropdown-item" onClick={() => onNavigate(View.RelationshipVisualizer)}>🕸️ Lore Web</button>
                        <button className="dropdown-item" onClick={() => onToggleSidebar('history')}>📚 History</button>
                    </DropdownMenu>
                </div>

                <button className="btn-secondary" onClick={onOpenHelp} title="Open Help Guide" aria-label="Open Help Guide">❓ Help</button>
                <button className={`btn-secondary ${killSwitch ? 'animate-pulse !border-red-500/50 !bg-red-500/20 !text-red-400' : ''}`} style={killSwitch ? { animationName: 'pulse' } : {}} onClick={onToggleKillSwitch} title="Toggle Kill Switch" aria-label="Toggle API Kill Switch">
                    {killSwitch ? '🔴' : '🛡️'} Guard
                </button>
                <button className="btn-primary" onClick={() => onToggleSidebar('settings')} title="Open Settings" aria-label="Open Settings Panel">⚙️ Settings</button>
            </div>
            <style>{`
                .btn-primary, .btn-secondary {
                    padding: 0.5rem 1rem;
                    border-radius: 0.375rem;
                    cursor: pointer;
                    transition: all 0.2s ease-in-out;
                    font-size: 0.875rem;
                    font-weight: 600;
                    text-transform: uppercase;
                    letter-spacing: 0.05em;
                    white-space: nowrap;
                }
                .btn-primary:hover:not(:disabled), .btn-secondary:hover:not(:disabled) {
                    transform: translateY(-2px);
                    filter: brightness(1.2);
                }
                .btn-primary:disabled, .btn-secondary:disabled {
                    opacity: 0.5;
                    cursor: not-allowed;
                }
                .btn-primary {
                    border: 1px solid #a855f7;
                    background: linear-gradient(145deg, #a855f7, #ec4899);
                    color: white;
                    box-shadow: 0 4px 15px -5px #a855f7, 0 2px 8px -6px #ec4899;
                }
                .btn-secondary {
                    border: 1px solid rgba(17, 219, 239, 0.4);
                    background: rgba(17, 219, 239, 0.1);
                    color: #11dbef;
                }
                .btn-secondary:hover:not(:disabled) {
                    border-color: #11dbef;
                    box-shadow: 0 0 15px -2px #11dbef;
                }
                .badge-yellow {
                    padding: 0.25rem 0.75rem;
                    background: rgba(234, 179, 8, 0.2);
                    border: 1px solid rgba(234, 179, 8, 0.5);
                    border-radius: 1rem;
                    color: #eab308;
                    font-size: 0.75rem;
                    font-weight: 600;
                }
                .badge-red {
                    padding: 0.25rem 0.75rem;
                    background: rgba(239, 68, 68, 0.2);
                    border: 1px solid rgba(239, 68, 68, 0.5);
                    border-radius: 1rem;
                    color: #ef4444;
                    font-size: 0.75rem;
                    font-weight: 600;
                }
                .dropdown-item {
                    display: block;
                    width: 100%;
                    padding: 0.75rem 1rem;
                    text-align: left;
                    font-size: 0.875rem;
                    color: #d1d5db;
                    background: none;
                    border: none;
                    cursor: pointer;
                }
                .dropdown-item:hover:not(:disabled) {
                    background-color: rgba(17, 219, 239, 0.1);
                    color: #11dbef;
                }
            `}</style>
        </header>
    );
};

export default Header;