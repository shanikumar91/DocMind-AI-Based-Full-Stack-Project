import { Component } from 'react'
import { AlertTriangle, RotateCcw } from 'lucide-react'

export default class ErrorBoundary extends Component {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  componentDidCatch(error, info) {
    console.error('DocMind render error:', error, info.componentStack)
  }

  render() {
    if (this.state.hasError) {
      return <main className="error-screen" role="alert">
        <div><AlertTriangle size={28} /><h1>Something went wrong</h1><p>Your documents are safe. Reload this view to continue.</p><button onClick={() => this.setState({ hasError: false })}><RotateCcw size={16} /> Try again</button></div>
      </main>
    }
    return this.props.children
  }
}
