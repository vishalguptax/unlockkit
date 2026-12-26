import { Component } from "@angular/core";
import { Lock } from "@unlockkit/angular";

@Component({
  selector: "app-root",
  imports: [Lock],
  template: `
    <h1>Savings</h1>
    <p *lock>Balance: €18,240.60</p>
  `,
})
export class App {}
