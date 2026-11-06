import {startSo} from '../v2/so_boot.js';
import {mountAlbumView} from '../v2/so_view.js';
export function mount(host,ctx,params={}){
 return mountAlbumView(host,ctx,params,startSo(ctx));
}
export default mount;
