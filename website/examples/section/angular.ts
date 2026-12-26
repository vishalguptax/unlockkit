import { Component } from "@angular/core";
import { Lock } from "@unlockkit/angular";

@Component({
  selector: "app-root",
  imports: [Lock],
  template: `
    <h1>Savings</h1>
    <p *lock>Balance: ₹2,84,650</p>
  `,
})
export class App {}
