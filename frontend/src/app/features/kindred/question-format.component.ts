import { Component, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

export class QuestionFormat {
  readonly formats = ['Open question','Single choice','Multiple choice','Yes or no','Rating','This or that'];
  format = this.formats[0];
  choices = ['', ''];

  get custom(): boolean {
    return ['Single choice','Multiple choice','This or that'].includes(this.format);
  }

  get options(): string[] | undefined {
    if(this.format==='Rating') return ['1','2','3','4','5'];
    if(this.format==='Yes or no') return ['Yes','No'];
    if(!this.custom) return undefined;
    return this.choices.slice(0, this.format==='This or that'?2:6).map(s=>s.trim()).filter(Boolean);
  }

  get multiple(): boolean {return this.format==='Multiple choice';}

  validate():string|null {
    const options=this.options;
    if(!options) return null;
    if(options.length<2) return 'Add at least two choices.';
    if(new Set(options.map(s=>s.toLowerCase())).size!==options.length) return 'Give each choice a different name.';
    return null;
  }

  reset():void {
    this.format=this.formats[0];
    this.choices=['',''];
  }
}

// Scoped to the page so switching between phone and desktop layouts keeps the draft.
export class WorldDraft {
  readonly question = signal('');
  readonly context = signal('');
  readonly showContext = signal(false);
  readonly topic = signal('PERSONAL_DEVELOPMENT');
  readonly topicManual = signal(false);
  readonly origin = signal('');
  readonly audience = signal('ANY');
  readonly answerFormat = new QuestionFormat();
}

@Component({
  selector:'kd-question-format',
  imports:[FormsModule],
  template:`
    @let form = value();
    <div role="group" aria-label="Question format" class="formats">
      @for (type of form.formats; track type) {
        <button type="button" [attr.aria-pressed]="form.format===type" (click)="form.format=type">{{type}}</button>
      }
    </div>
    @if(form.custom){
      <div class="choices">
        @for (choice of form.choices; track $index; let i=$index) {
          @if(form.format!=='This or that' || i<2){
            <label>
              <span aria-hidden="true" [class.square]="form.multiple"></span>
              <input type="text" maxlength="80" [attr.aria-label]="'Choice '+(i+1)"
                [placeholder]="'Choice '+(i+1)" [(ngModel)]="form.choices[i]" [ngModelOptions]="{standalone:true}">
              @if(form.choices.length>2 && form.format!=='This or that'){
                <button type="button" [attr.aria-label]="'Remove choice '+(i+1)" (click)="form.choices.splice(i,1)">×</button>
              }
            </label>
          }
        }
      </div>
      @if(form.format!=='This or that' && form.choices.length<6){
        <button class="add" type="button" (click)="form.choices.push('')">＋ Add choice</button>
      }
      <p>{{form.multiple ? 'Readers can choose several answers.' : 'Readers can choose one answer.'}}</p>
    } @else if(form.options) {
      <div class="sample" aria-label="Poll preview">
        @for(option of form.options; track option){ <span>{{ option }}</span> }
      </div>
    }
  `,
  styles:[`
    :host{display:block;width:100%;margin:8px 0 16px;color:var(--navy)}
    .formats,.sample{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
    .formats button,.sample span{padding:8px 14px;border:1px solid var(--line);font-size:13px;border-radius:24px;background:white;color:var(--navy);font-weight:550}
    .formats button[aria-pressed=true]{background:var(--navy);border-color:var(--navy);color:white}
    .formats button:hover{border-color:var(--navy)}
    .choices{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:8px;margin-top:12px}
    label{display:flex;align-items:center;gap:8px;background:white;border:1px solid var(--line);padding:0 12px;border-radius:12px}
    label:focus-within{border-color:var(--burgundy);box-shadow:0 0 0 2px var(--blush)}
    label input:focus-visible{outline:none;box-shadow:none}
    label span{height:14px;width:14px;flex:none;border-radius:50%;border:1px solid #8493af}
    label .square{border-radius:3px}
    input{flex:1;min-width:0;background:transparent;border:0;font:15px/1.5 var(--font-body);padding:10px 0}
    label button{font-size:20px;padding:6px}
    .add,p{font:13px/1.5 var(--font-body);margin-top:8px}
    .add{color:var(--burgundy);font-weight:600}
    p{color:#536384}.sample{margin-top:10px}.sample span{background:var(--tone-1)}
  `],
})
export class QuestionFormatComponent {
  readonly value=input.required<QuestionFormat>();
}
