import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module';

describe('API authentication (e2e)',()=>{
 let app:INestApplication;let baseUrl:string;
 beforeAll(async()=>{process.env.JWT_SECRET??='e2e-test-secret-at-least-32-characters';const moduleRef=await Test.createTestingModule({imports:[AppModule]}).compile();app=moduleRef.createNestApplication();app.setGlobalPrefix('api');await app.listen(0);const address=app.getHttpServer().address();baseUrl=`http://127.0.0.1:${address.port}`;});
 afterAll(async()=>{await app?.close()});
 it('rejects private API calls without a bearer token',async()=>{const response=await fetch(`${baseUrl}/api/clients`);expect(response.status).toBe(401)});
});
