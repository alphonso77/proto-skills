import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as ecs from 'aws-cdk-lib/aws-ecs';
import * as ecsPatterns from 'aws-cdk-lib/aws-ecs-patterns';
import * as rds from 'aws-cdk-lib/aws-rds';
import type { Construct } from 'constructs';

export interface AppStackProps extends cdk.StackProps {
  appName: string;
  apiPort: number;
  dbName: string;
}

// Minimal, readable production shape: VPC -> RDS Postgres (private) -> Fargate API behind an ALB.
// Deliberately omitted (each deserves an ADR when needed): HTTPS + domain, autoscaling policy,
// Multi-AZ RDS, WAF, CDN for the web app.
export class AppStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: AppStackProps) {
    super(scope, id, props);
    const { appName, apiPort, dbName } = props;
    const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

    const vpc = new ec2.Vpc(this, 'Vpc', { maxAzs: 2, natGateways: 1 });

    const db = new rds.DatabaseInstance(this, 'Postgres', {
      engine: rds.DatabaseInstanceEngine.postgres({ version: rds.PostgresEngineVersion.VER_16 }),
      instanceType: ec2.InstanceType.of(ec2.InstanceClass.T4G, ec2.InstanceSize.MICRO),
      vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      databaseName: dbName,
      credentials: rds.Credentials.fromGeneratedSecret(dbName),
      allocatedStorage: 20,
      multiAz: false,
      deletionProtection: false,
      removalPolicy: cdk.RemovalPolicy.SNAPSHOT,
    });

    const cluster = new ecs.Cluster(this, 'Cluster', { vpc, containerInsightsV2: ecs.ContainerInsights.ENABLED });

    const image = ecs.ContainerImage.fromAsset(repoRoot, { file: 'apps/api/Dockerfile' });

    // DATABASE_URL assembled at task start from the RDS-managed secret; never stored in plain text.
    const secret = db.secret;
    if (!secret) throw new Error('RDS secret missing');
    const dbEnv = {
      PGUSER: ecs.Secret.fromSecretsManager(secret, 'username'),
      PGPASSWORD: ecs.Secret.fromSecretsManager(secret, 'password'),
      PGHOST: ecs.Secret.fromSecretsManager(secret, 'host'),
      PGPORT: ecs.Secret.fromSecretsManager(secret, 'port'),
      PGDATABASE: ecs.Secret.fromSecretsManager(secret, 'dbname'),
    };
    const urlFromParts =
      'export DATABASE_URL="postgres://$PGUSER:$PGPASSWORD@$PGHOST:$PGPORT/$PGDATABASE"';

    const service = new ecsPatterns.ApplicationLoadBalancedFargateService(this, 'Api', {
      cluster,
      cpu: 256,
      memoryLimitMiB: 512,
      desiredCount: 1,
      publicLoadBalancer: true,
      taskImageOptions: {
        image,
        containerPort: apiPort,
        environment: { NODE_ENV: 'production', API_PORT: String(apiPort), LOG_LEVEL: 'info', CORS_ORIGINS: '' },
        secrets: dbEnv,
        command: ['sh', '-c', `${urlFromParts} && exec node apps/api/dist/server.js`],
      },
    });
    service.targetGroup.configureHealthCheck({ path: '/health', healthyHttpCodes: '200' });
    db.connections.allowDefaultPortFrom(service.service, 'API to Postgres');

    // One-off migration task: run it after each deploy that changes the schema.
    const migrate = new ecs.FargateTaskDefinition(this, 'MigrateTask', { cpu: 256, memoryLimitMiB: 512 });
    migrate.addContainer('migrate', {
      image,
      secrets: dbEnv,
      environment: { NODE_ENV: 'production' },
      command: ['sh', '-c', `${urlFromParts} && node apps/api/dist/db/migrate.js`],
      logging: ecs.LogDrivers.awsLogs({ streamPrefix: `${appName}-migrate` }),
    });
    db.connections.allowDefaultPortFrom(service.service.connections, 'migrate to Postgres');

    new cdk.CfnOutput(this, 'ApiUrl', { value: `http://${service.loadBalancer.loadBalancerDnsName}` });
    new cdk.CfnOutput(this, 'ClusterName', { value: cluster.clusterName });
    new cdk.CfnOutput(this, 'MigrateTaskDefinition', { value: migrate.taskDefinitionArn });
    new cdk.CfnOutput(this, 'RunMigration', {
      value: `aws ecs run-task --cluster ${cluster.clusterName} --task-definition ${migrate.taskDefinitionArn} --launch-type FARGATE --network-configuration "awsvpcConfiguration={subnets=[${vpc.privateSubnets.map((s) => s.subnetId).join(',')}],securityGroups=[${service.service.connections.securityGroups[0]?.securityGroupId}]}"`,
    });
  }
}
