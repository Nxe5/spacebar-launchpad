# Contributing Guidelines

Thank you for your interest in contributing to Spacebar Labs Launchpad! This document provides guidelines and instructions for contributing.

## Code of Conduct

- Be respectful and inclusive
- Welcome newcomers and help them learn
- Focus on constructive feedback
- Respect different opinions and experiences

## Getting Started

1. **Fork the repository**
2. **Clone your fork**: `git clone https://github.com/your-username/launchpad.git`
3. **Create a branch**: `git checkout -b feature/your-feature-name`
4. **Make your changes**
5. **Test your changes**: `npm run test`
6. **Commit your changes**: Follow commit message guidelines
7. **Push to your fork**: `git push origin feature/your-feature-name`
8. **Open a Pull Request**

## Development Setup

See [Getting Started Guide](../development/getting-started.md) for detailed setup instructions.

## Contribution Types

### Bug Reports

1. Check existing issues first
2. Use the bug report template
3. Include:
   - Clear description
   - Steps to reproduce
   - Expected vs actual behavior
   - Environment details
   - Screenshots if applicable

### Feature Requests

1. Check existing feature requests
2. Use the feature request template
3. Include:
   - Clear description
   - Use cases
   - Proposed solution
   - Alternatives considered

### Code Contributions

1. **Small fixes**: Bug fixes, typos, documentation
2. **Features**: New functionality
3. **Refactoring**: Code improvements
4. **Tests**: Test coverage improvements

## Code Standards

### TypeScript

- Use TypeScript for all new code
- Avoid `any` types
- Define interfaces for data structures
- Use type guards for runtime checks

### Code Style

Follow the [Code Style Guide](../development/code-style.md):

- Maximum 20-25 lines per function
- Keep files under 300 lines
- Use meaningful variable names
- Add comments for complex logic

### Testing

- Write tests for new features
- Maintain >80% test coverage
- Test edge cases and error conditions
- Update tests when modifying existing code

### Documentation

- Update documentation for new features
- Add JSDoc comments for public APIs
- Include examples in documentation
- Keep README files up to date

## Commit Messages

Follow [Conventional Commits](https://www.conventionalcommits.org/):

```
type(scope): subject

body (optional)

footer (optional)
```

### Types

- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation changes
- `style`: Code style changes (formatting, etc.)
- `refactor`: Code refactoring
- `test`: Test additions/changes
- `chore`: Build process, dependencies

### Examples

```
feat(device): add serial port connection support

fix(manifest): handle missing optional fields gracefully

docs(api): update IPC communication documentation

refactor(store): simplify device state management
```

## Pull Request Process

### Before Submitting

- [ ] Code follows style guidelines
- [ ] Tests pass: `npm run test`
- [ ] Type checking passes: `npm run type-check`
- [ ] Linting passes: `npm run lint`
- [ ] Documentation is updated
- [ ] Commit messages follow conventions

### PR Description

Include:

1. **Summary**: Brief description of changes
2. **Type**: Bug fix, feature, refactoring, etc.
3. **Changes**: Detailed list of changes
4. **Testing**: How to test the changes
5. **Screenshots**: If UI changes (if applicable)

### Example PR Description

```markdown
## Summary
Adds serial port connection support for device modules.

## Type
Feature

## Changes
- Implement SerialConnection class
- Add serial port detection
- Add connection error handling
- Update device module interface

## Testing
1. Connect a device via serial port
2. Verify connection in device selector
3. Test disconnect functionality
4. Verify error handling for invalid ports

## Related Issues
Closes #123
```

## Review Process

1. **Automated checks**: CI runs tests and linting
2. **Code review**: At least one maintainer reviews
3. **Feedback**: Address review comments
4. **Approval**: PR approved and merged

### Addressing Review Comments

- Be responsive to feedback
- Ask questions if unclear
- Update code based on suggestions
- Mark comments as resolved when addressed

## Device Modules

### Contributing Official Modules

1. Contact maintainers for approval
2. Follow module development guidelines
3. Include comprehensive tests
4. Provide documentation
5. Sign manifest with official key

### Contributing Community Modules

1. Create module following guidelines
2. Test thoroughly
3. Document usage
4. Share in community forum
5. Submit PR to community modules directory

See [Creating Device Modules](../modules/creating-modules.md) for details.

## Documentation

### Contributing Documentation

- Fix typos and grammar
- Improve clarity
- Add examples
- Update outdated information
- Add new guides

### Documentation Standards

- Use Markdown format
- Include code examples
- Keep language clear and concise
- Update related docs when changing APIs

## Release Process

### Versioning

We follow [Semantic Versioning](https://semver.org/):

- **MAJOR**: Breaking changes
- **MINOR**: New features (backward compatible)
- **PATCH**: Bug fixes

### Release Notes

Include in release notes:

- New features
- Bug fixes
- Breaking changes
- Migration guides (if needed)

## Getting Help

- **GitHub Issues**: For bugs and feature requests
- **Discussions**: For questions and discussions
- **Discord**: For real-time chat (if available)

## Recognition

Contributors are recognized in:

- README.md contributors section
- Release notes
- GitHub contributors page

## License

By contributing, you agree that your contributions will be licensed under the MIT License.

## Questions?

If you have questions about contributing:

1. Check existing documentation
2. Search GitHub issues
3. Open a discussion
4. Contact maintainers

Thank you for contributing to Spacebar Labs Launchpad! 🚀

