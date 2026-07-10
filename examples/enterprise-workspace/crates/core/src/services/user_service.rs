use crate::domain::user::User;
use crate::ports::user_repo::UserRepo;
use std::sync::Arc;

/// 应用服务：用例编排。依赖 trait，不依赖具体存储。
pub struct UserService {
    repo: Arc<dyn UserRepo>,
}

impl UserService {
    pub fn new(repo: Arc<dyn UserRepo>) -> Self {
        Self { repo }
    }

    pub async fn get_user(&self, id: &str) -> anyhow::Result<Option<User>> {
        self.repo.find_by_id(id).await
    }

    pub async fn register(
        &self,
        id: impl Into<String>,
        name: impl Into<String>,
        email: impl Into<String>,
    ) -> anyhow::Result<User> {
        let user = User::new(id, name, email);
        self.repo.save(&user).await?;
        Ok(user)
    }
}
