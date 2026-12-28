interface HTMLElement { moveBefore?(node:Node, before:Node|null):void }
type Workspace = {
  attach(panel:HTMLElement, key:string):void;
  park(keys:Set<string>):void;
  local:Map<string,string>;
  nested:boolean;
  lab:boolean;
};
type StackControls = {
  choose(panel:HTMLElement,trigger:HTMLButtonElement):void;
  reset():void;
  stop(panel?:HTMLElement):void;
  turn(panel:HTMLElement,old:HTMLElement,current:HTMLElement,direction:number):void;
  scroll(panel:HTMLElement,event:WheelEvent,cycle:(direction:number)=>void):boolean;
};
interface Window {
  dockStacks(change:(id:string,mode:string)=>void):StackControls;
  dockWorkspace(names:Record<string,string>, open:(key:string)=>void):Workspace;
}
declare const studies:Record<string,[string,string,string,string]>;
declare const paths:Record<string,string>;
declare function $(name:'inset'):HTMLInputElement;
declare function $(name:string):HTMLElement;
declare function clamp(n:number,min:number,max:number):number;
declare function plate(key:string):string;
declare function icon(key:string):string;
declare function setDockFinish(material:string):boolean;
