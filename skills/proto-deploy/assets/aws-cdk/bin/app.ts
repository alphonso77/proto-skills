import * as cdk from 'aws-cdk-lib';
import { AppStack } from '../lib/stack.js';

const app = new cdk.App();
new AppStack(app, '__APP_NAME__', {
  appName: '__APP_NAME__',
  apiPort: __API_PORT__,
  dbName: '__DB_NAME__',
  env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: process.env.CDK_DEFAULT_REGION },
});
