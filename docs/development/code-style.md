# Code Style Guidelines

This document outlines the coding standards and conventions for Spacebar Labs Launchpad.

## General Principles

1. **Clarity over Cleverness**: Write code that is easy to understand
2. **Consistency**: Follow established patterns
3. **Maintainability**: Consider future developers
4. **Performance**: But not at the expense of readability

## TypeScript

### Type Safety

- Use TypeScript for all new code
- Avoid `any` - use `unknown` if type is truly unknown
- Define interfaces for all data structures
- Use type guards for runtime type checking

```typescript
// Good
interface Device {
  id: string;
  name: string;
}

function isDevice(obj: unknown): obj is Device {
  return (
    typeof obj === 'object' &&
    obj !== null &&
    'id' in obj &&
    'name' in obj
  );
}

// Bad
function processDevice(device: any) {
  // ...
}
```

### Naming Conventions

- **PascalCase**: Classes, interfaces, types, components
- **camelCase**: Variables, functions, methods
- **UPPER_SNAKE_CASE**: Constants
- **kebab-case**: File names (except components: PascalCase)

```typescript
// Good
class DeviceManager {}
interface DeviceConfig {}
const MAX_RETRIES = 3;
function connectDevice() {}

// File: device-manager.ts
// Component: DeviceManager.tsx
```

## File Organization

### File Size

- Keep files under 300 lines when possible
- Split large files into smaller, focused modules
- One class/component per file (with exceptions)

### File Structure

```typescript
// 1. Imports (external, then internal)
import React from 'react';
import { useAppStore } from '../store/appStore';

// 2. Types/Interfaces
interface ComponentProps {
  // ...
}

// 3. Constants
const DEFAULT_TIMEOUT = 5000;

// 4. Component/Class
export function Component({ prop }: ComponentProps) {
  // ...
}

// 5. Exports (if needed)
export type { ComponentProps };
```

## React Components

### Component Structure

```typescript
// Good
interface HeaderProps {
  title: string;
  onAction?: () => void;
}

export function Header({ title, onAction }: HeaderProps) {
  const handleClick = () => {
    onAction?.();
  };

  return (
    <header>
      <h1>{title}</h1>
      {onAction && <button onClick={handleClick}>Action</button>}
    </header>
  );
}
```

### Hooks

- Use custom hooks for reusable logic
- Keep hooks focused and single-purpose
- Extract complex logic into hooks

```typescript
// Good
function useDeviceConnection(deviceId: string) {
  const [connected, setConnected] = useState(false);
  
  useEffect(() => {
    // Connection logic
  }, [deviceId]);
  
  return { connected };
}
```

### Performance

- Use `React.memo` for expensive components
- Memoize callbacks with `useCallback`
- Memoize computed values with `useMemo`

```typescript
// Good
const MemoizedComponent = React.memo(Component);

const handleClick = useCallback(() => {
  // ...
}, [dependencies]);

const expensiveValue = useMemo(() => {
  return computeExpensiveValue(data);
}, [data]);
```

## Error Handling

### Try-Catch Blocks

```typescript
// Good
async function loadDevice(id: string) {
  try {
    const device = await fetchDevice(id);
    return device;
  } catch (error) {
    if (error instanceof DeviceNotFoundError) {
      console.warn(`Device ${id} not found`);
      return null;
    }
    throw error; // Re-throw unexpected errors
  }
}
```

### Error Types

- Create custom error classes for specific errors
- Include helpful error messages
- Preserve error context

```typescript
// Good
export class ManifestError extends Error {
  constructor(message: string, public manifestPath?: string) {
    super(message);
    this.name = 'ManifestError';
  }
}
```

## Async/Await

### Prefer Async/Await

```typescript
// Good
async function loadData() {
  const data = await fetch('/api/data');
  return data.json();
}

// Avoid
function loadData() {
  return fetch('/api/data').then(res => res.json());
}
```

### Error Handling

```typescript
// Good
async function processDevice() {
  try {
    await connect();
    await configure();
  } catch (error) {
    handleError(error);
    throw error;
  }
}
```

## Comments

### When to Comment

- **Complex logic**: Explain why, not what
- **Non-obvious behavior**: Document quirks
- **Public APIs**: JSDoc comments for exported functions

```typescript
// Good
/**
 * Loads a device manifest from the specified path.
 * Validates the manifest schema and verifies signature if present.
 * 
 * @param modulePath - Path to the module directory
 * @returns Promise resolving to the loaded manifest
 * @throws {ManifestError} If manifest is invalid or cannot be loaded
 */
async function loadManifest(modulePath: string): Promise<DeviceManifest> {
  // ...
}

// Complex logic explanation
// We need to check both paths because in development, modules
// are in the project root, but in production they're bundled
const modulesPath = process.env.NODE_ENV === 'development'
  ? join(app.getAppPath(), '..', 'modules')
  : join(app.getAppPath(), 'modules');
```

### What Not to Comment

```typescript
// Bad - Obvious
// Increment counter
counter++;

// Bad - Commented out code
// const oldValue = 42;
```

## Functions

### Keep Functions Small

- Maximum 20-25 lines per function
- Single responsibility
- Extract reusable logic

```typescript
// Good
function validateDevice(device: Device): boolean {
  return device.id && device.name && device.type;
}

function processDevice(device: Device): void {
  if (!validateDevice(device)) {
    throw new Error('Invalid device');
  }
  // Process...
}

// Bad
function processDevice(device: Device): void {
  // 50+ lines of validation, processing, error handling...
}
```

### Function Parameters

- Maximum 3-4 parameters
- Use objects for many parameters
- Provide defaults when appropriate

```typescript
// Good
interface LoadOptions {
  timeout?: number;
  retries?: number;
  verbose?: boolean;
}

function loadDevice(id: string, options: LoadOptions = {}) {
  const { timeout = 5000, retries = 3 } = options;
  // ...
}
```

## Testing

### Test Structure

- One test file per source file
- Test file naming: `*.test.ts` or `*.spec.ts`
- Group related tests with `describe`

```typescript
describe('ManifestLoader', () => {
  describe('loadManifest', () => {
    it('should load valid manifest', async () => {
      // ...
    });
    
    it('should throw error for invalid manifest', async () => {
      // ...
    });
  });
});
```

## Formatting

### Prettier Configuration

The project uses Prettier for automatic formatting. Configuration in `.prettierrc`:

- Single quotes
- 2 spaces indentation
- Semicolons
- 100 character line width

### ESLint Rules

Key ESLint rules:
- No unused variables
- No console.log (use console.warn/error)
- React hooks rules enforced

## Import Organization

```typescript
// 1. External dependencies
import React from 'react';
import { useState } from 'react';

// 2. Internal absolute imports
import { useAppStore } from '@/store/appStore';

// 3. Relative imports
import './styles.css';
```

## Naming

### Variables

- Use descriptive names
- Avoid abbreviations (except well-known)
- Boolean variables: `is*`, `has*`, `should*`

```typescript
// Good
const isConnected = true;
const hasPermissions = false;
const deviceCount = 5;

// Bad
const conn = true;
const perms = false;
const cnt = 5;
```

## Best Practices

1. **DRY (Don't Repeat Yourself)**: Extract common code
2. **KISS (Keep It Simple)**: Prefer simple solutions
3. **YAGNI (You Aren't Gonna Need It)**: Don't over-engineer
4. **SOLID Principles**: Especially Single Responsibility

## Code Review Checklist

- [ ] Follows TypeScript best practices
- [ ] No `any` types (except where necessary)
- [ ] Functions are small and focused
- [ ] Error handling is appropriate
- [ ] Comments explain why, not what
- [ ] Tests are included for new features
- [ ] No console.log statements
- [ ] Follows naming conventions

