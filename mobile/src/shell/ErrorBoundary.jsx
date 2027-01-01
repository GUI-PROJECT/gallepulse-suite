import { Component } from "react";
import { RotateCw } from "lucide-react";
import { Button } from "../ui";

export default class ErrorBoundary extends Component {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidUpdate(before) {
    if (this.state.failed && before.place !== this.props.place) this.setState({ failed: false });
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <section className="failed" role="alert">
        <h1>Something <em>went wrong</em></h1>
        <p className="muted">This page could not be shown. Your saved things are not changed.</p>
        <Button icon={RotateCw} onClick={() => this.setState({ failed: false })}>Try again</Button>
      </section>
    );
  }
}
