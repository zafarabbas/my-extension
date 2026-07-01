// Module-Federation entry must be loaded asynchronously so the shared scope is initialized first.
import('./bootstrap').catch(err => console.error(err));
