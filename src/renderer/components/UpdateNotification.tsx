/**
 * Update notification component
 * Shows update status and allows user to download/install updates
 */

import React, { useEffect, useState } from 'react';

interface UpdateInfo {
  version: string;
  releaseDate: string;
  releaseNotes?: string;
  downloadProgress?: number;
}

export default function UpdateNotification() {
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [currentVersion, setCurrentVersion] = useState<string>('');

  useEffect(() => {
    // Get current version
    if (window.electronAPI?.update?.getVersion) {
      window.electronAPI.update.getVersion().then((result: { version: string }) => {
        setCurrentVersion(result.version);
      });
    }

    // Set up event listeners
    if (window.electronAPI?.update) {
      const update = window.electronAPI.update;

      update.onChecking(() => {
        setIsChecking(true);
        setError(null);
      });

      update.onAvailable((info: UpdateInfo) => {
        setIsChecking(false);
        setUpdateInfo(info);
        setError(null);
      });

      update.onNotAvailable(() => {
        setIsChecking(false);
        setUpdateInfo(null);
        setError(null);
      });

      update.onProgress((info: UpdateInfo) => {
        setIsDownloading(true);
        setDownloadProgress(info.downloadProgress || 0);
      });

      update.onDownloaded((info: UpdateInfo) => {
        setIsDownloading(false);
        setUpdateInfo(info);
        setDownloadProgress(100);
      });

      update.onError((error: { message: string }) => {
        setIsChecking(false);
        setIsDownloading(false);
        setError(error.message);
      });
    }

    // Check for updates on mount (only in production)
    if (process.env.NODE_ENV === 'production' && window.electronAPI?.update?.check) {
      window.electronAPI.update.check();
    }
  }, []);

  const handleCheckForUpdates = async () => {
    if (!window.electronAPI?.update?.check) return;
    
    setIsChecking(true);
    setError(null);
    const result = await window.electronAPI.update.check();
    
    if (!result.success) {
      setError(result.error || 'Failed to check for updates');
      setIsChecking(false);
    }
  };

  const handleDownload = async () => {
    if (!window.electronAPI?.update?.download) return;
    
    setIsDownloading(true);
    setError(null);
    const result = await window.electronAPI.update.download();
    
    if (!result.success) {
      setError(result.error || 'Failed to download update');
      setIsDownloading(false);
    }
  };

  const handleInstall = async () => {
    if (!window.electronAPI?.update?.install) return;
    
    const result = await window.electronAPI.update.install();
    if (!result.success) {
      setError(result.error || 'Failed to install update');
    }
    // App will restart automatically if install succeeds
  };

  // Don't show anything if no update available and not checking
  if (!updateInfo && !isChecking && !error) {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 max-w-md">
      <div className="bg-card border border-border rounded-lg shadow-lg p-4">
        {error && (
          <div className="mb-3 p-2 bg-red-500/10 border border-red-500/20 rounded text-sm text-red-500">
            Error: {error}
          </div>
        )}

        {isChecking && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
            </svg>
            Checking for updates...
          </div>
        )}

        {updateInfo && (
          <div className="space-y-3">
            <div>
              <h3 className="font-semibold text-sm">Update Available</h3>
              <p className="text-xs text-muted-foreground">
                Version {updateInfo.version} is available
                {currentVersion && ` (Current: ${currentVersion})`}
              </p>
              {updateInfo.releaseNotes && (
                <div className="mt-2 text-xs text-muted-foreground max-h-32 overflow-y-auto">
                  {updateInfo.releaseNotes}
                </div>
              )}
            </div>

            {isDownloading ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span>Downloading...</span>
                  <span>{Math.round(downloadProgress)}%</span>
                </div>
                <div className="w-full bg-muted rounded-full h-2">
                  <div
                    className="bg-primary h-2 rounded-full transition-all duration-300"
                    style={{ width: `${downloadProgress}%` }}
                  ></div>
                </div>
              </div>
            ) : downloadProgress === 100 ? (
              <div className="flex gap-2">
                <button
                  onClick={handleInstall}
                  className="flex-1 px-3 py-1.5 bg-primary text-primary-foreground rounded text-sm font-medium hover:bg-primary/90"
                >
                  Install & Restart
                </button>
                <button
                  onClick={() => {
                    setUpdateInfo(null);
                    setDownloadProgress(0);
                  }}
                  className="px-3 py-1.5 border border-border rounded text-sm hover:bg-muted"
                >
                  Later
                </button>
              </div>
            ) : (
              <div className="flex gap-2">
                <button
                  onClick={handleDownload}
                  className="flex-1 px-3 py-1.5 bg-primary text-primary-foreground rounded text-sm font-medium hover:bg-primary/90"
                >
                  Download
                </button>
                <button
                  onClick={() => setUpdateInfo(null)}
                  className="px-3 py-1.5 border border-border rounded text-sm hover:bg-muted"
                >
                  Dismiss
                </button>
              </div>
            )}
          </div>
        )}

        {!updateInfo && !isChecking && error && (
          <button
            onClick={handleCheckForUpdates}
            className="mt-2 text-xs text-primary hover:underline"
          >
            Check for updates
          </button>
        )}
      </div>
    </div>
  );
}

