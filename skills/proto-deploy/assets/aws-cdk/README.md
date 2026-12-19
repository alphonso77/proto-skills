# AWS infrastructure for __APP_NAME__ (CDK)

VPC (2 AZs, 1 NAT) -> RDS Postgres 16 (private) -> ECS Fargate API from `apps/api/Dockerfile`
behind a public ALB, health check on `/health`, plus a one-off migration task.

```bash
cd infra/aws-cdk && npm install
export AWS_PROFILE=<profile> CDK_DEFAULT_ACCOUNT=<account-id> CDK_DEFAULT_REGION=<region>
npx cdk bootstrap          # once per account/region
npx cdk synth
npx cdk deploy             # outputs ApiUrl and a ready-to-run RunMigration command
npx cdk destroy            # tear down (RDS keeps a final snapshot)
```

Not included on purpose (write an ADR when you add them): HTTPS certificate and domain,
autoscaling policy, Multi-AZ, WAF, CDN for the web app. Expect tens of dollars a month in
fixed cost (NAT + RDS + ALB) before traffic.
