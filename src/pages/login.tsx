import type { AppPage } from "@/screens/frame";
import { SignInScreen } from "@/screens/sign-in";

const LoginPage: AppPage = () => <SignInScreen />;
LoginPage.frame = false;
export default LoginPage;
