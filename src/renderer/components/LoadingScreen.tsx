function LoadingScreen() {
  return (
    <div className="flex h-screen w-screen items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-6">
        {/* Logo */}
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-lg bg-gradient-to-br from-primary to-primary/70 shadow-lg"></div>
          <span className="text-2xl font-semibold">Spacebar Labs</span>
        </div>

        {/* Spinner */}
        <div className="relative">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-muted border-t-primary"></div>
          {/* Outer ring for extra visual effect */}
          <div className="absolute inset-0 h-10 w-10 animate-spin rounded-full border-4 border-transparent border-r-primary/30" style={{ animationDirection: 'reverse', animationDuration: '1.5s' }}></div>
        </div>

        {/* Loading text with dots animation */}
        <div className="flex items-center gap-1">
          <p className="text-sm text-muted-foreground">Loading</p>
          <div className="flex gap-1">
            <span className="loading-dot" style={{ animationDelay: '0ms' }}>.</span>
            <span className="loading-dot" style={{ animationDelay: '200ms' }}>.</span>
            <span className="loading-dot" style={{ animationDelay: '400ms' }}>.</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default LoadingScreen;

