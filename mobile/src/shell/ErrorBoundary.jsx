import { Component } from "react";
import { RotateCw } from "lucide-react";
import { Button } from "../ui";
import Top from "./Top";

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
    const retry = () => this.setState({ failed: false });
    const message = (
      <section className="failed" role="alert">
        <h1>Something <em>went wrong</em></h1>
        <p className="muted">This page could not be shown. Your saved things are not changed.</p>
        <Button icon={RotateCw} onClick={retry}>Try again</Button>
      </section>
    );
    // `whole` is the outer boundary: the shell itself failed, so draw a header here.
    if (!this.props.whole) return message;
    return <div className="shell"><Top onSos={retry} />{message}</div>;
  }
}
