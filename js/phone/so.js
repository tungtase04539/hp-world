import {startSo} from '../v2/so_boot.js';
import {mountJournal} from '../v2/so_view.js';
export function mount(host,ctx,params={}){
 return mountJournal(host,ctx,params,startSo(ctx));
}
export default mount;
