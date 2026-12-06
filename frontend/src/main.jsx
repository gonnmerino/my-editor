import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import {AuthProvider} from './auth/AuthContext.jsx'
import AuthGate from './components/AuthGate.jsx'
import PublicNote from './PublicNote.jsx'

const isPublicView = window.location.pathname.startsWith('/view/')

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {isPublicView ? (
      <PublicNote />
    ) : (
      <AuthProvider>
        <AuthGate>
          <App />
        </AuthGate>
      </AuthProvider>
    )}
  </StrictMode>,
)
