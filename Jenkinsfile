pipeline {
    agent { label 'jenkins-slave-1' }

    options {
        disableConcurrentBuilds()
        skipDefaultCheckout(true)
    }

    environment {
        SERVICE_NAME = "develop-tool-portal-web"
        DOCKER_USERNAME = "lamld2510"
        DOCKER_REGISTRY = "docker.io"
        IMAGE_NAME = "${DOCKER_USERNAME}/${SERVICE_NAME}"
        CACHE_REPO = "${DOCKER_USERNAME}/${SERVICE_NAME}-cache"
        NAMESPACE = "dev-tool-application"
        CONFIGMAP_NAME = "${SERVICE_NAME}-config"
        DEPLOY_FILE = "cicd/k8s/deployment.yaml"
        NODE_PORT = 31200
    }

    stages {
        stage('Checkout SCM') {
            steps {
                // Chỉ lấy commit hiện tại, không tải lịch sử và tag: nhanh hơn nhiều so với clone đầy đủ.
                checkout([$class: 'GitSCM',
                    branches: scm.branches,
                    userRemoteConfigs: scm.userRemoteConfigs,
                    extensions: [
                        [$class: 'CloneOption', depth: 1, shallow: true, noTags: true],
                        // Giữ bản clone cũ để lần sau chỉ tải commit mới; dọn file sinh ra từ lần build trước (dist, node_modules, k8s-*.yaml).
                        [$class: 'CleanBeforeCheckout', deleteUntrackedNestedRepositories: true]
                    ]])
                script {
                    def sha = sh(script: 'git rev-parse HEAD', returnStdout: true).trim()
                    def subject = sh(script: 'git log -1 --pretty=%s', returnStdout: true).trim()
                    def author = sh(script: 'git log -1 --pretty=%an', returnStdout: true).trim()
                    // Hiện commit đang build ngay trên trang Jenkins (Jenkins không tự tính được danh sách thay đổi khi clone nông).
                    currentBuild.displayName = "#${env.BUILD_NUMBER} · ${sha.substring(0, 7)}"
                    currentBuild.description = "${sha.substring(0, 7)} · ${subject} (${author})"
                }
            }
        }

        stage('Build Angular App') {
            steps {
                sh '''
                    echo "Installing dependencies..."
                    npm ci
                    echo "Building Angular..."
                    npm run build-prod
                '''
            }
        }

        stage('Build & Push Docker Image') {
            steps {
                script {
                    env.GIT_SHORT = sh(script: 'git rev-parse --short=7 HEAD', returnStdout: true).trim()
                    env.IMAGE_TAG = "${env.GIT_SHORT}-${env.BUILD_NUMBER}"
                }
                sh '''
                    echo "Building image with Kaniko..."
                    /opt/jenkins-agent/build-kaniko.sh
                '''
            }
        }

        stage('Generate & Apply ConfigMap') {
            steps {
                sh '''
                    chmod +x cicd/scripts/create-configmap.sh
                    ./cicd/scripts/create-configmap.sh
                '''
            }
        }

        stage('Generate Deployment YAML') {
            steps {
                sh '''
                    chmod +x cicd/scripts/generate-deployment.sh
                    ./cicd/scripts/generate-deployment.sh
                '''
            }
        }

        stage('Apply & Restart Deployment') {
            steps {
                sh '''
                    chmod +x cicd/scripts/apply-deployment.sh
                    ./cicd/scripts/apply-deployment.sh
                '''
            }
        }
    }

    post {
        always {
            archiveArtifacts artifacts: 'k8s-*.yaml', allowEmptyArchive: true
            echo 'Build & Deploy finished.'
        }
        failure {
            echo 'Build or Deploy failed. Check logs for details.'
        }
    }
}
