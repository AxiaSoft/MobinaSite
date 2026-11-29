// Portable production entry point for Windows, macOS, and Linux.
process.env.NODE_ENV = 'production';
await import('./index.js');
