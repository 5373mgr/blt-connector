plugins {
    kotlin("jvm") version "2.4.20" apply false
}

allprojects {
    repositories {
        mavenCentral()
        // beat-linkのフォーク(本家8.1.0-SNAPSHOTベース)が依存するcrate-digger 0.2.2-SNAPSHOTはMaven Centralに無く、
        // Central Portalのスナップショットリポジトリにしか無い(依存解決はプロジェクトごとなので全プロジェクトに置く)。
        // スナップショットは一定期間(約90日)で削除されるため、beat-link-fork側でタイムスタンプ付きの版を固定している。
        // 取得できなくなったら本家crate-diggerの正式版(またはその時点の最新スナップショット)に更新すること。
        maven("https://central.sonatype.com/repository/maven-snapshots/") {
            content { includeModule("org.deepsymmetry", "crate-digger") }
        }
    }
}

// プロジェクトパスに非ASCII文字(このリポジトリ名の「個人開発」等)が含まれると、
// GradleのTestワーカーのクラスローディングがWindows上でClassNotFoundExceptionを起こす既知の問題を回避するため、
// ビルド出力先をOSの一時ディレクトリ配下(ASCIIパス)に逃がす。コンパイル/実行自体はプロジェクトパスのままで問題ない。
// GitHub Actions等のCI環境(作業ディレクトリが常にASCIIパス)ではこの回避策は不要かつ、
// ビルド成果物のパスが実行環境ごとに変わってしまい扱いにくくなるため、CI=true の時は無効化する
// (GitHub ActionsはワークフローでCI環境変数を自動的にtrueへ設定する)。
if (System.getenv("CI").isNullOrEmpty()) {
    subprojects {
        layout.buildDirectory.set(
            File(System.getProperty("java.io.tmpdir"), "blt-connector-build/${project.name}")
        )
    }
}
