import {privateStorage} from '../src/api/private_storage.js';
await privateStorage({disableS3:true,configFile:process.env.SUPABASE_CONFIG_FILE,keyFile:process.env.SUPABASE_SERVICE_ROLE_FILE,s3File:'',bucket:process.env.SUPABASE_PRIVATE_BUCKET||'game-private'}).ensureBucket();
console.log('Private bucket verified');
