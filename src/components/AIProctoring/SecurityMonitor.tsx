import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Shield, AlertTriangle, Eye, Keyboard, Monitor } from 'lucide-react';

interface SecurityMonitorProps {
  onViolation: (type: string, message: string) => void;
  isActive: boolean;
}

interface SecurityEvent {
  timestamp: number;
  type: 'tab_switch' | 'copy_paste' | 'right_click' | 'dev_tools' | 'fullscreen_exit';
  details: string;
}

export const SecurityMonitor = ({ onViolation, isActive }: SecurityMonitorProps) => {
  const [events, setEvents] = useState<SecurityEvent[]>([]);
  const [securityScore, setSecurityScore] = useState(100);
  const [blockedAttempts, setBlockedAttempts] = useState(0);

  useEffect(() => {
    if (!isActive) return;

    const addSecurityEvent = (type: SecurityEvent['type'], details: string) => {
      const event: SecurityEvent = {
        timestamp: Date.now(),
        type,
        details
      };
      
      setEvents(prev => [...prev.slice(-10), event]);
      setSecurityScore(prev => Math.max(0, prev - 10));
      setBlockedAttempts(prev => prev + 1);
      onViolation('security', details);
    };

    // Tab visibility detection
    const handleVisibilityChange = () => {
      if (document.hidden) {
        addSecurityEvent('tab_switch', 'Tab switched or window minimized');
      }
    };

    // Copy/paste detection
    const handleCopy = (e: ClipboardEvent) => {
      e.preventDefault();
      addSecurityEvent('copy_paste', 'Copy operation blocked');
    };

    const handlePaste = (e: ClipboardEvent) => {
      e.preventDefault();
      addSecurityEvent('copy_paste', 'Paste operation blocked');
    };

    // Right-click detection
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      addSecurityEvent('right_click', 'Right-click menu blocked');
    };

    // Keyboard shortcuts detection
    const handleKeyDown = (e: KeyboardEvent) => {
      // Block common shortcuts
      if ((e.ctrlKey || e.metaKey) && ['c', 'v', 'x', 'a', 's', 'f', 'i', 'j', 'u'].includes(e.key.toLowerCase())) {
        e.preventDefault();
        addSecurityEvent('copy_paste', `Keyboard shortcut blocked: Ctrl+${e.key.toUpperCase()}`);
      }
      
      // Block F12, Ctrl+Shift+I (Developer tools)
      if (e.key === 'F12' || (e.ctrlKey && e.shiftKey && e.key === 'I')) {
        e.preventDefault();
        addSecurityEvent('dev_tools', 'Developer tools access blocked');
      }

      // Block Escape key (potential fullscreen exit)
      if (e.key === 'Escape') {
        e.preventDefault();
        addSecurityEvent('fullscreen_exit', 'Escape key blocked');
      }
    };

    // Fullscreen detection
    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) {
        addSecurityEvent('fullscreen_exit', 'Fullscreen mode exited');
      }
    };

    // Add event listeners
    document.addEventListener('visibilitychange', handleVisibilityChange);
    document.addEventListener('copy', handleCopy);
    document.addEventListener('paste', handlePaste);
    document.addEventListener('contextmenu', handleContextMenu);
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('fullscreenchange', handleFullscreenChange);

    // Attempt to enter fullscreen
    if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => {
        addSecurityEvent('fullscreen_exit', 'Failed to enter fullscreen mode');
      });
    }

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      document.removeEventListener('copy', handleCopy);
      document.removeEventListener('paste', handlePaste);
      document.removeEventListener('contextmenu', handleContextMenu);
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      
      // Exit fullscreen on cleanup
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen();
      }
    };
  }, [isActive, onViolation]);

  const getSecurityColor = () => {
    if (securityScore >= 80) return 'default';
    if (securityScore >= 60) return 'secondary';
    return 'destructive';
  };

  const getEventIcon = (type: SecurityEvent['type']) => {
    switch (type) {
      case 'tab_switch': return <Monitor className="h-3 w-3" />;
      case 'copy_paste': return <Keyboard className="h-3 w-3" />;
      case 'right_click': return <Eye className="h-3 w-3" />;
      case 'dev_tools': return <Shield className="h-3 w-3" />;
      case 'fullscreen_exit': return <Monitor className="h-3 w-3" />;
    }
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Shield className="h-5 w-5" />
            <span>Security Monitor</span>
          </div>
          <Badge variant={getSecurityColor()}>
            Score: {securityScore}%
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Security Stats */}
        <div className="grid grid-cols-3 gap-4 text-center">
          <div>
            <div className="text-2xl font-bold text-destructive">{blockedAttempts}</div>
            <div className="text-sm text-muted-foreground">Blocked</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-primary">{events.length}</div>
            <div className="text-sm text-muted-foreground">Events</div>
          </div>
          <div>
            <div className="text-2xl font-bold text-primary">{securityScore}%</div>
            <div className="text-sm text-muted-foreground">Security</div>
          </div>
        </div>

        {/* Recent Events */}
        {events.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-sm font-medium">Recent Security Events</h4>
            <div className="space-y-1 max-h-32 overflow-y-auto">
              {events.slice(-5).reverse().map((event, index) => (
                <div key={index} className="flex items-center space-x-2 p-2 bg-muted rounded text-xs">
                  {getEventIcon(event.type)}
                  <span className="flex-1">{event.details}</span>
                  <span className="text-muted-foreground">
                    {new Date(event.timestamp).toLocaleTimeString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Security Alerts */}
        {securityScore < 70 && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>
              Multiple security violations detected. Assessment integrity may be compromised.
            </AlertDescription>
          </Alert>
        )}

        {/* Active Protections */}
        <div className="space-y-2">
          <h4 className="text-sm font-medium">Active Protections</h4>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="flex items-center space-x-1 p-1">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
              <span>Copy/Paste Blocked</span>
            </div>
            <div className="flex items-center space-x-1 p-1">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
              <span>Right-click Disabled</span>
            </div>
            <div className="flex items-center space-x-1 p-1">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
              <span>Tab Switch Detection</span>
            </div>
            <div className="flex items-center space-x-1 p-1">
              <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
              <span>DevTools Blocked</span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};