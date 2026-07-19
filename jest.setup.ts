import '@testing-library/jest-dom';
import { configure } from 'mobx';

// Enforce that state mutations happen in actions
configure({
  enforceActions: 'always',
});
