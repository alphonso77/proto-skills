# AWS (CDK): ECS Fargate + RDS Postgres + ALB

Best when the user needs control, VPC networking, IAM, compliance posture, or already lives
in AWS. Trade-off: more infrastructure code, higher fixed monthly cost for a small app,
more to operate.

## What gets generated: `infra/aws-cdk/`

```
bin/app.ts          CDK app; stack name from __APP_NAME__, env from CDK_DEFAULT_*
lib/stack.ts        VPC (2 AZs, 1 NAT), RDS Postgres 16 (t4g.micro, private subnets),
                    ECS cluster + Fargate service from apps/api/Dockerfile behind an ALB,
                    DATABASE_URL assembled from the RDS secret, health check on /health,
                    a one-off "migrate" task definition
package.json, tsconfig.json, cdk.json
README.md           bootstrap, deploy, run-migration and teardown commands
```

The stack is intentionally minimal and readable. Things it does not do and that deserve an
ADR when needed: HTTPS/ACM certificate and a domain, autoscaling policies, Multi-AZ RDS,
WAF, a CDN for the web app.

## First deploy

```bash
cd infra/aws-cdk && npm install
export AWS_PROFILE=<profile> CDK_DEFAULT_ACCOUNT=<acct> CDK_DEFAULT_REGION=<region>
npx cdk bootstrap                  # once per account/region
npx cdk synth                      # verify
npx cdk deploy                     # creates VPC, RDS, ECS, ALB; prints the ALB URL
# migrations: run the one-off task the stack defines (command printed in outputs), e.g.
aws ecs run-task --cluster <cluster> --task-definition <migrate-task> --launch-type FARGATE --network-configuration "<from outputs>"
```

## Cost note to pass on

NAT gateway + RDS + ALB is roughly tens of dollars a month before any traffic. For a
prototype with no users, Railway or deferring is cheaper; say so if the user picked AWS for
a demo.
