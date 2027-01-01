import { getItem, BLOCKS } from "./blocks.js";

export const RECIPES = [
  { id:"planks", name:"Oak Planks ×4", ingredients:{log:1}, output:{id:"planks",count:4} },
  { id:"sticks", name:"Sticks ×4", ingredients:{planks:2}, output:{id:"stick",count:4} },
  { id:"crafting_table", name:"Crafting Table", ingredients:{planks:4}, output:{id:"crafting_table",count:1} },
  { id:"wooden_pickaxe", name:"Wooden Pickaxe", ingredients:{planks:3,stick:2}, output:{id:"wooden_pickaxe",count:1} },
  { id:"wooden_axe", name:"Wooden Axe", ingredients:{planks:3,stick:2}, output:{id:"wooden_axe",count:1} },
  { id:"wooden_shovel", name:"Wooden Shovel", ingredients:{planks:1,stick:2}, output:{id:"wooden_shovel",count:1} },
  { id:"stone_pickaxe", name:"Stone Pickaxe", ingredients:{cobblestone:3,stick:2}, output:{id:"stone_pickaxe",count:1} },
  { id:"torch", name:"Torches ×4", ingredients:{coal:1,stick:1}, output:{id:"torch",count:4} },
  { id:"redstone_wire", name:"Redstone Dust ×4", ingredients:{redstone:1}, output:{id:"redstone_wire",count:4} },
  { id:"redstone_torch", name:"Redstone Torch", ingredients:{redstone:1,stick:1}, output:{id:"redstone_torch",count:1} },
  { id:"lever", name:"Lever", ingredients:{cobblestone:1,stick:1}, output:{id:"lever",count:1} },
  { id:"redstone_lamp", name:"Redstone Lamp", ingredients:{glowstone:1,redstone:4}, output:{id:"redstone_lamp",count:1} },
];

export class Inventory {
  constructor() {
    this.slots=Array.from({length:36},()=>null);
    this.selected=0;
    this.load();
    if (!this.slots.some(Boolean)) this.seedStarterItems();
  }

  seedStarterItems() {
    this.add("wooden_pickaxe",1);
    this.add("bread",8);
    this.add("torch",16);
    this.add("dirt",32);
    this.add("planks",16);
    this.add("stick",8);
  }

  load() {
    try {
      const data=JSON.parse(localStorage.getItem("blockworld-inventory-v2")||"null");
      if (data && Array.isArray(data.slots) && data.slots.length===36) {
        this.slots=data.slots.map(stack=>stack&&stack.id&&stack.count>0?{id:stack.id,count:stack.count,durability:stack.durability??null}:null);
        this.selected=Math.max(0,Math.min(8,Number(data.selected)||0));
      }
    } catch(error) {}
  }

  save() {
    try { localStorage.setItem("blockworld-inventory-v2",JSON.stringify({slots:this.slots,selected:this.selected})); } catch(error) {}
  }

  get(index) { return this.slots[index]||null; }
  getSelected() { return this.slots[this.selected]||null; }
  getSelectedItem() { const stack=this.getSelected(); return stack?getItem(stack.id):null; }
  count(id) { return this.slots.reduce((total,stack)=>total+(stack?.id===id?stack.count:0),0); }

  add(id,count=1,durability=null) {
    const item=getItem(id);
    if (!item) return count;
    const maxStack=item.stack||64;
    let remaining=count;
    if (maxStack>1) {
      for (let i=0;i<this.slots.length && remaining>0;i++) {
        const stack=this.slots[i];
        if (stack?.id===id && stack.count<maxStack) {
          const amount=Math.min(maxStack-stack.count,remaining);
          stack.count+=amount;
          remaining-=amount;
        }
      }
    }
    for (let i=0;i<this.slots.length && remaining>0;i++) {
      if (!this.slots[i]) {
        const amount=Math.min(maxStack,remaining);
        this.slots[i]={id,count:amount,durability};
        remaining-=amount;
      }
    }
    this.save();
    return remaining;
  }

  remove(id,count=1) {
    if (this.count(id)<count) return false;
    let remaining=count;
    for (let i=this.slots.length-1;i>=0 && remaining>0;i--) {
      const stack=this.slots[i];
      if (!stack || stack.id!==id) continue;
      const amount=Math.min(stack.count,remaining);
      stack.count-=amount;
      remaining-=amount;
      if (stack.count<=0) this.slots[i]=null;
    }
    this.save();
    return true;
  }

  consumeSelected(amount=1) {
    const stack=this.getSelected();
    if (!stack || stack.count<amount) return false;
    stack.count-=amount;
    if (stack.count<=0) this.slots[this.selected]=null;
    this.save();
    return true;
  }

  damageSelected(amount=1) {
    const stack=this.getSelected();
    if (!stack) return false;
    const item=getItem(stack.id);
    if (!item?.durability) return false;
    stack.durability=(stack.durability??item.durability)-amount;
    if (stack.durability<=0) {
      this.slots[this.selected]=null;
      this.save();
      return true;
    }
    this.save();
    return false;
  }

  select(index) {
    this.selected=((index%9)+9)%9;
    this.save();
  }

  craft(recipe) {
    if (!recipe || !Object.entries(recipe.ingredients).every(([id,count])=>this.count(id)>=count)) return false;
    const outputItem=getItem(recipe.output.id);
    if (!outputItem) return false;
    const freeSpace=this.slots.some(stack=>!stack) || this.slots.some(stack=>stack?.id===recipe.output.id && stack.count<outputItem.stack);
    if (!freeSpace) return false;
    for (const [id,count] of Object.entries(recipe.ingredients)) this.remove(id,count);
    this.add(recipe.output.id,recipe.output.count);
    return true;
  }

  useFood() {
    const stack=this.getSelected();
    const item=stack&&getItem(stack.id);
    if (!item?.food) return 0;
    const food=item.food;
    this.consumeSelected(1);
    return food;
  }

  swap(from,to) {
    if (from===to || from<0 || to<0 || from>=36 || to>=36) return;
    const temp=this.slots[from];
    this.slots[from]=this.slots[to];
    this.slots[to]=temp;
    this.save();
  }

  reset() {
    this.slots=Array.from({length:36},()=>null);
    this.selected=0;
    this.seedStarterItems();
    this.save();
  }
}
