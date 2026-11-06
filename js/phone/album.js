import {startSo} from '../v2/so_boot.js';
import {mountAlbumView} from '../v2/so_view.js';
import {removePhoneSoHeading} from './so.js';
export function mount(host,ctx,params={}){
 const dispose=mountAlbumView(host,ctx,params,startSo(ctx));
 removePhoneSoHeading(host);
 return dispose;
}
export default mount;
