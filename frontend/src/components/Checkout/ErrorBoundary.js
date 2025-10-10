import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error, info) {
    console.error('ErrorBoundary caught', error, info);
    if (this.props.onError) this.props.onError(error);
  }
  render() {
    if (this.state.error) {
      return <div style={{ color: 'red' }}>Ocurrió un error en el checkout. Probá otro número de tarjeta o intentá más tarde.</div>;
    }
    return this.props.children;
  }
}