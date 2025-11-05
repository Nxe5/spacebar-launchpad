function Donation() {
  return (
    <div className="flex flex-1 flex-col overflow-auto p-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">Support Spacebar Labs</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Help us continue building amazing hardware and software
        </p>
      </div>

      <div className="max-w-3xl mx-auto space-y-6">
        {/* Main Donation Card */}
        <div className="rounded-lg border border-border bg-card p-8 text-center">
          <div className="mb-6">
            <div className="mx-auto h-16 w-16 rounded-full bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center mb-4">
              <svg
                className="h-8 w-8 text-primary-foreground"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"
                />
              </svg>
            </div>
            <h2 className="text-xl font-semibold mb-2">Thank you for your support!</h2>
            <p className="text-muted-foreground">
              Your contributions help us continue developing innovative hardware and software
              solutions for the maker community.
            </p>
          </div>

          {/* Donation Methods */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-8">
            {/* GitHub Sponsors */}
            <a
              href="https://github.com/sponsors/spacebarlabs"
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg border border-border bg-card p-6 hover:bg-accent transition-colors"
            >
              <div className="flex items-center justify-center mb-3">
                <svg className="h-8 w-8" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
                </svg>
              </div>
              <h3 className="font-semibold mb-2">GitHub Sponsors</h3>
              <p className="text-sm text-muted-foreground">
                Support us monthly through GitHub Sponsors
              </p>
            </a>

            {/* PayPal */}
            <a
              href="https://paypal.me/spacebarlabs"
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg border border-border bg-card p-6 hover:bg-accent transition-colors"
            >
              <div className="flex items-center justify-center mb-3">
                <svg className="h-8 w-8" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M7.076 21.337H2.47a.641.641 0 0 1-.633-.74L4.944.901C5.026.382 5.474 0 5.998 0h7.46c2.57 0 4.578.543 5.69 1.81 1.174 1.351 1.05 3.3.93 4.853v.071c-.084 1.125-.232 2.581-.232 2.581s-.07.688.482.931c.618.28 1.35.52 2.384.52h3.5c.42 0 .79.28.885.692l1.5 6.5c.118.51-.27.99-.791.99h-6.5a.786.786 0 0 1-.785-.625l-.5-2.5c-.084-.42-.42-.625-.785-.625h-3.5c-.42 0-.79.28-.885.692l-1.5 6.5c-.07.31.21.625.5.625h2.5c.42 0 .79.28.885.692l.5 2.5c.084.42.42.625.785.625h3.5c.42 0 .79.28.885.692l1.5 6.5c.118.51-.27.99-.791.99h-6.5a.786.786 0 0 1-.785-.625l-.5-2.5c-.084-.42-.42-.625-.785-.625h-3.5c-.42 0-.79.28-.885.692l-1.5 6.5c-.07.31.21.625.5.625z" />
                </svg>
              </div>
              <h3 className="font-semibold mb-2">PayPal</h3>
              <p className="text-sm text-muted-foreground">
                Make a one-time or recurring donation
              </p>
            </a>
          </div>
        </div>

        {/* What Your Support Helps */}
        <div className="rounded-lg border border-border bg-card p-6">
          <h2 className="text-lg font-semibold mb-4">What Your Support Helps</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex items-start space-x-3">
              <div className="flex-shrink-0">
                <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                  <svg
                    className="h-5 w-5 text-primary"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M13 10V3L4 14h7v7l9-11h-7z"
                    />
                  </svg>
                </div>
              </div>
              <div>
                <h3 className="font-medium text-sm">Feature Development</h3>
                <p className="text-xs text-muted-foreground mt-1">
                  New features and improvements to the Launchpad application
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-3">
              <div className="flex-shrink-0">
                <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                  <svg
                    className="h-5 w-5 text-primary"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z"
                    />
                  </svg>
                </div>
              </div>
              <div>
                <h3 className="font-medium text-sm">Hardware Innovation</h3>
                <p className="text-xs text-muted-foreground mt-1">
                  Research and development of new hardware products
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-3">
              <div className="flex-shrink-0">
                <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                  <svg
                    className="h-5 w-5 text-primary"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
                    />
                  </svg>
                </div>
              </div>
              <div>
                <h3 className="font-medium text-sm">Documentation</h3>
                <p className="text-xs text-muted-foreground mt-1">
                  Comprehensive guides and tutorials for users
                </p>
              </div>
            </div>

            <div className="flex items-start space-x-3">
              <div className="flex-shrink-0">
                <div className="h-8 w-8 rounded-full bg-primary/10 flex items-center justify-center">
                  <svg
                    className="h-5 w-5 text-primary"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M18.364 5.636l-3.536 3.536m0 5.656l3.536 3.536M9.172 9.172L5.636 5.636m3.536 9.192l-3.536 3.536M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-5 0a4 4 0 11-8 0 4 4 0 018 0z"
                    />
                  </svg>
                </div>
              </div>
              <div>
                <h3 className="font-medium text-sm">Community Support</h3>
                <p className="text-xs text-muted-foreground mt-1">
                  Active support and engagement with our user community
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Thank You Message */}
        <div className="rounded-lg border border-primary/20 bg-primary/5 p-6 text-center">
          <p className="text-sm text-muted-foreground">
            Every contribution, no matter the size, makes a difference. Thank you for being part of
            the Spacebar Labs community!
          </p>
        </div>
      </div>
    </div>
  );
}

export default Donation;

