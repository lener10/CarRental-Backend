import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import dataSource from '../src/data-source';
import { User } from '../src/users/entities/user.entity';
import { UserRole } from '../src/common/enums/domain.enums';
async function main(){const {ADMIN_EMAIL,ADMIN_PASSWORD,ADMIN_FIRST_NAME,ADMIN_LAST_NAME}=process.env;if(!ADMIN_EMAIL||!ADMIN_PASSWORD||!ADMIN_FIRST_NAME||!ADMIN_LAST_NAME)throw new Error('Set ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_FIRST_NAME and ADMIN_LAST_NAME');if(ADMIN_PASSWORD.length<12)throw new Error('ADMIN_PASSWORD must contain at least 12 characters');await dataSource.initialize();try{const repo=dataSource.getRepository(User),email=ADMIN_EMAIL.toLowerCase();if(await repo.exists({where:{email}}))throw new Error('An account with this email already exists');await repo.save(repo.create({email,firstName:ADMIN_FIRST_NAME,lastName:ADMIN_LAST_NAME,role:UserRole.ADMIN,isActive:true,passwordHash:await bcrypt.hash(ADMIN_PASSWORD,12)}));console.log('Administrator created.');}finally{await dataSource.destroy();}}
main().catch(error=>{console.error(error.message);process.exitCode=1});
