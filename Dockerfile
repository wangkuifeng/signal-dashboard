# 1. 使用 Node 20 官方轻量级镜像 (与 package.json 中 @types/node 对应)
FROM node:20-alpine

# 2. 设置工作目录
WORKDIR /app

# 3. 仅复制依赖配置文件以利用 Docker 缓存
COPY package*.json ./

# 4. 安装依赖
RUN npm install

# 5. 复制前端所有源代码到容器内
COPY . .

# 6. 执行 Next.js 生产环境构建
RUN npm run build

# 7. 声明暴露 3000 端口
EXPOSE 3000

# 8. 启动生产服务
CMD ["npm", "start"]