import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import { AuthProvider } from './features/auth/AuthProvider';
import { router } from './app/router';
import { captureRef, onRefCaptured } from './lib/signupSource';
import { countRef } from './lib/refStats';
import { captureInvite } from './lib/shopInvite';
import './index.css';

onRefCaptured((ref) => countRef('visits', ref));
captureRef();
captureInvite();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <RouterProvider router={router} />
    </AuthProvider>
  </StrictMode>,
);
