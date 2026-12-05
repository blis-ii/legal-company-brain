#!/usr/bin/env bash
# Cria (ou reaproveita) a infraestrutura da demo na conta do Workshop Studio. Idempotente.
#   bucket privado  -> recebe o pacote do código a cada publicação
#   security group  -> só a porta 80 aberta (sem SSH: o acesso é pelo SSM)
#   EC2 t3.large    -> Amazon Linux 2023 + Docker; roda o docker-compose da demo
. "$(dirname "$0")/comum.sh"

echo "Conta $CONTA, região $AWS_DEFAULT_REGION"

# 1. Bucket privado
if ! aws_ s3api head-bucket --bucket "$BUCKET" 2>/dev/null; then
  aws_ s3api create-bucket --bucket "$BUCKET" >/dev/null
fi
aws_ s3api put-public-access-block --bucket "$BUCKET" --public-access-block-configuration \
  BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
echo "bucket: $BUCKET (acesso público bloqueado)"

# 2. Rede: VPC padrão (ou a única) e uma subnet pública
VPC="$(aws_ ec2 describe-vpcs --filters Name=is-default,Values=true --query 'Vpcs[0].VpcId' --output text)"
[ "$VPC" = "None" ] && VPC="$(aws_ ec2 describe-vpcs --query 'Vpcs[0].VpcId' --output text)"
SUBNET="$(aws_ ec2 describe-subnets --filters Name=vpc-id,Values="$VPC" Name=map-public-ip-on-launch,Values=true \
  --query 'Subnets[0].SubnetId' --output text)"
[ "$SUBNET" = "None" ] && { echo "Nenhuma subnet pública na $VPC" >&2; exit 1; }

SG="$(aws_ ec2 describe-security-groups --filters Name=vpc-id,Values="$VPC" Name=group-name,Values="$NOME-web" \
  --query 'SecurityGroups[0].GroupId' --output text)"
if [ "$SG" = "None" ]; then
  SG="$(aws_ ec2 create-security-group --vpc-id "$VPC" --group-name "$NOME-web" \
    --description "Legal Company Brain demo: HTTP" --query GroupId --output text)"
  aws_ ec2 authorize-security-group-ingress --group-id "$SG" --protocol tcp --port 80 --cidr 0.0.0.0/0 >/dev/null
fi
echo "vpc: $VPC  subnet: $SUBNET  sg: $SG (porta 80)"

# 3. Perfil de instância
if [ -z "$PERFIL" ]; then
  PERFIL="$(aws_ iam list-instance-profiles \
    --query "InstanceProfiles[?Roles[?RoleName=='WSParticipantRole']]|[0].InstanceProfileName" --output text)"
fi
[ "$PERFIL" = "None" ] && { echo "Defina LCB_PERFIL com um instance profile que tenha SSM e S3." >&2; exit 1; }
echo "perfil: $PERFIL"

# 4. EC2 (reaproveita a que já existir com a tag Name=$NOME)
ID="$(aws_ ec2 describe-instances --filters Name=tag:Name,Values="$NOME" \
  Name=instance-state-name,Values=pending,running,stopping,stopped \
  --query 'Reservations[0].Instances[0].InstanceId' --output text)"
if [ "$ID" = "None" ]; then
  AMI="$(aws_ ssm get-parameter --name /aws/service/ami-amazon-linux-latest/al2023-ami-kernel-default-x86_64 \
    --query Parameter.Value --output text)"
  ID="$(aws_ ec2 run-instances --image-id "$AMI" --instance-type "$TIPO" \
    --subnet-id "$SUBNET" --security-group-ids "$SG" \
    --iam-instance-profile Name="$PERFIL" \
    --block-device-mappings 'DeviceName=/dev/xvda,Ebs={VolumeSize=30,VolumeType=gp3}' \
    --metadata-options HttpTokens=required \
    --user-data "file://$(arq "$AQUI/user-data.sh")" \
    --tag-specifications "ResourceType=instance,Tags=[{Key=Name,Value=$NOME},{Key=Projeto,Value=legal-company-brain}]" \
    --query 'Instances[0].InstanceId' --output text)"
  echo "instância criada: $ID"
else
  aws_ ec2 start-instances --instance-ids "$ID" >/dev/null || true
  echo "instância reaproveitada: $ID"
fi
aws_ ec2 wait instance-running --instance-ids "$ID"
DNS="$(aws_ ec2 describe-instances --instance-ids "$ID" --query 'Reservations[0].Instances[0].PublicDnsName' --output text)"

printf 'ID=%s\nDNS=%s\nBUCKET=%s\n' "$ID" "$DNS" "$BUCKET" > "$ESTADO"
echo "pronto: http://$DNS  (o Docker leva ~2 min para instalar no primeiro boot)"
