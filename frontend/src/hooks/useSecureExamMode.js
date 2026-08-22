import { useState, useEffect, useRef, useCallback } from 'react';
import { examsApi } from '../api/exams';
import { useNotification } from '../context/NotificationContext';

export const MAX_VIOLATIONS = 3;
const COOLDOWN_MS = 3000;

export function useSecureExamMode(examId, candidateId, onTerminated) {
  const [hasStarted, setHasStarted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [violationsCount, setViolationsCount] = useState(0);
  const [isTerminated, setIsTerminated] = useState(false);
  const [fullscreenError, setFullscreenError] = useState(null);
  const [lastViolationReason, setLastViolationReason] = useState(null);

  const { showToast } = useNotification();
  const lastViolationTime = useRef(0);
  const containerRef = useRef(null);
  const isBypassed = useRef(false);

  // Sync initial violations from server if they exist
  useEffect(() => {
    if (examId && candidateId && hasStarted) {
      async function syncViolations() {
        try {
          const res = await examsApi.getViolations(examId, candidateId);
          if (res && res.violations) {
            const count = res.violations.length;
            setViolationsCount(count);
            if (count >= MAX_VIOLATIONS) {
              setIsTerminated(true);
              if (onTerminated) onTerminated();
            }
          }
        } catch (err) {
          console.error('Failed to sync initial violations:', err.message);
        }
      }
      syncViolations();
    }
  }, [examId, candidateId, hasStarted, onTerminated]);

  // Log violation to server helper
  const reportViolation = useCallback(async (type, metadata = {}) => {
    const now = Date.now();
    if (now - lastViolationTime.current < COOLDOWN_MS) {
      console.log(`[Secure Mode] Debounced violation trigger of type: ${type}`);
      return;
    }
    lastViolationTime.current = now;

    const nextCount = violationsCount + 1;
    setViolationsCount(nextCount);
    setLastViolationReason(type);

    // Call API to persist
    try {
      const res = await examsApi.recordViolation(examId, {
        candidate_id: candidateId,
        violation_type: type,
        violation_count: Math.min(nextCount, MAX_VIOLATIONS),
        metadata: {
          timestamp: new Date().toISOString(),
          screenResolution: `${window.innerWidth}x${window.innerHeight}`,
          ...metadata
        }
      });

      if (res && res.status === 'EXPELLED') {
        setIsTerminated(true);
        if (onTerminated) onTerminated();
        showToast('danger', 'Security Protocol Violation', 'Max violations reached. Exam has been automatically terminated.');
      } else {
        if (nextCount === 1) {
          showToast('warning', 'Security Warning (1/3)', 'Warning: You have left the examination window/fullscreen mode. This incident has been recorded.');
        } else if (nextCount === 2) {
          showToast('warning', 'Security Warning (2/3)', 'Second security violation detected. One more violation may terminate your examination.');
        }
      }
    } catch (err) {
      console.error('Failed to record violation:', err.message);
      showToast('danger', 'Telemetry Error', 'Failed to communicate security event to central server.');
    }
  }, [examId, candidateId, violationsCount, onTerminated, showToast]);

  // Request browser Fullscreen
  const startSecureExam = useCallback(async (element, forceBypass = false) => {
    if (!element) return;
    containerRef.current = element;
    setFullscreenError(null);

    if (forceBypass) {
      isBypassed.current = true;
      setIsFullscreen(true);
      setHasStarted(true);
      showToast('info', 'Secure Mode Bypassed', 'Fullscreen checks disabled for sandbox compatibility. All other monitoring active.');
      return;
    }

    try {
      if (element.requestFullscreen) {
        await element.requestFullscreen();
      } else if (element.webkitRequestFullscreen) {
        await element.webkitRequestFullscreen();
      } else if (element.msRequestFullscreen) {
        await element.msRequestFullscreen();
      } else {
        throw new Error('Fullscreen API not supported by browser');
      }
      isBypassed.current = false;
      setIsFullscreen(true);
      setHasStarted(true);
    } catch (err) {
      console.error('Fullscreen request rejected:', err);
      setFullscreenError('Secure fullscreen mode could not be activated. Please allow fullscreen access and try again.');
      setHasStarted(false);
    }
  }, [showToast]);

  const restoreFullscreen = useCallback(async () => {
    if (containerRef.current) {
      try {
        const element = containerRef.current;
        if (element.requestFullscreen) {
          await element.requestFullscreen();
        } else if (element.webkitRequestFullscreen) {
          await element.webkitRequestFullscreen();
        }
        setIsFullscreen(true);
        setFullscreenError(null);
      } catch (err) {
        console.error('Fullscreen restoration rejected:', err);
        setFullscreenError('Failed to return to fullscreen. Please click and try again.');
      }
    }
  }, []);

  // Monitor fullscreen change events
  useEffect(() => {
    if (!hasStarted) return;

    const handleFullscreenChange = () => {
      if (isBypassed.current) {
        setIsFullscreen(true);
        return;
      }

      const isCurrentlyFullscreen = !!(
        document.fullscreenElement ||
        document.webkitFullscreenElement ||
        document.mozFullScreenElement ||
        document.msFullscreenElement
      );

      setIsFullscreen(isCurrentlyFullscreen);

      if (!isCurrentlyFullscreen && !isTerminated) {
        reportViolation('FULLSCREEN_EXIT', { trigger: 'user_exit' });
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange);
    document.addEventListener('mozfullscreenchange', handleFullscreenChange);
    document.addEventListener('MSFullscreenChange', handleFullscreenChange);

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange);
      document.removeEventListener('mozfullscreenchange', handleFullscreenChange);
      document.removeEventListener('MSFullscreenChange', handleFullscreenChange);
    };
  }, [hasStarted, isTerminated, reportViolation]);

  // Monitor tab switches & visibility changes
  useEffect(() => {
    if (!hasStarted || isTerminated) return;

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        reportViolation('TAB_SWITCH', { state: 'visibility_hidden' });
      }
    };

    const handleWindowBlur = () => {
      // Small timeout to confirm visibility change isn't picking it up first
      setTimeout(() => {
        if (document.visibilityState === 'hidden') {
          // Already handled by visibilitychange
          return;
        }
        reportViolation('FOCUS_LOST', { trigger: 'window_blur' });
      }, 200);
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [hasStarted, isTerminated, reportViolation]);

  // Restrict keyboard shortcut commands
  useEffect(() => {
    if (!hasStarted || isTerminated) return;

    const handleKeyDown = (e) => {
      const isCtrl = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();

      // Block F12, Ctrl+C, Ctrl+V, Ctrl+X, Ctrl+A, Ctrl+U, Ctrl+S
      if (
        e.key === 'F12' ||
        (isCtrl && (key === 'c' || key === 'v' || key === 'x' || key === 'a' || key === 'u' || key === 's'))
      ) {
        e.preventDefault();
        e.stopPropagation();
        showToast('warning', 'Shortcut Restricted', 'This command is disabled during Secure Exam Mode.');
        return false;
      }
    };

    const handleContextMenu = (e) => {
      e.preventDefault();
      e.stopPropagation();
      showToast('warning', 'Context Menu Disabled', 'Right-click menu is disabled during Secure Exam Mode.');
      return false;
    };

    document.addEventListener('keydown', handleKeyDown, true);
    document.addEventListener('contextmenu', handleContextMenu, true);

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
      document.removeEventListener('contextmenu', handleContextMenu, true);
    };
  }, [hasStarted, isTerminated, showToast]);

  // Prevent accidental navigation/page close
  useEffect(() => {
    if (!hasStarted || isTerminated) return;

    const handleBeforeUnload = (e) => {
      const msg = 'An examination is currently active. Leaving this page will submit or terminate your progress.';
      e.returnValue = msg;
      return msg;
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [hasStarted, isTerminated]);

  return {
    hasStarted,
    isFullscreen,
    violationsCount,
    isTerminated,
    fullscreenError,
    lastViolationReason,
    startSecureExam,
    restoreFullscreen
  };
}
