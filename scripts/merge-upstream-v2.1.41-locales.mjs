/** Additive 2.1.41 merge: preserve all existing translations and their original order. */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const keys = [
  '{0} skill',
  'This chat is being deleted',
  'Chat changed while choosing a project',
  'Worker and helper projects are inherited from their owning chat',
  'This chat already belongs to a local project',
  'Project not found in the active local catalog',
  'Installing a Skill requires create permission',
  'File reading is disabled',
  'Creating project knowledge is disabled',
  'ECC learning changes require project write permission and session recording',
  'Choose distinct projects'
];

const translations = {
  de: [
    '{0} Skill', 'Dieser Chat wird gelöscht', 'Der Chat hat sich während der Projektauswahl geändert',
    'Projekte von Workern und Helfern werden vom zugehörigen Chat übernommen',
    'Dieser Chat gehört bereits zu einem lokalen Projekt', 'Projekt im aktiven lokalen Katalog nicht gefunden',
    'Zum Installieren einer Skill ist die Berechtigung zum Erstellen erforderlich', 'Dateien lesen ist deaktiviert',
    'Projektwissen erstellen ist deaktiviert',
    'Änderungen am ECC-Lernen erfordern Schreibrechte für das Projekt und Sitzungsaufzeichnung',
    'Wähle unterschiedliche Projekte'
  ],
  es: [
    '{0} skill', 'Se está eliminando este chat', 'El chat cambió mientras seleccionabas un proyecto',
    'Los proyectos de los workers y asistentes se heredan del chat al que pertenecen',
    'Este chat ya pertenece a un proyecto local', 'No se encontró el proyecto en el catálogo local activo',
    'Para instalar una Skill necesitas permiso de creación', 'La lectura de archivos está desactivada',
    'La creación de conocimiento del proyecto está desactivada',
    'Para modificar el aprendizaje ECC se requiere permiso de escritura en el proyecto y registro de sesiones',
    'Elige proyectos diferentes'
  ],
  fr: [
    '{0} compétence', 'Cette conversation est en cours de suppression',
    'La conversation a changé pendant le choix du projet',
    'Les projets des workers et assistants sont hérités de leur conversation principale',
    'Cette conversation appartient déjà à un projet local', 'Projet introuvable dans le catalogue local actif',
    'Installer une compétence nécessite une autorisation de création', 'La lecture des fichiers est désactivée',
    'La création de connaissances du projet est désactivée',
    "Modifier l’apprentissage ECC nécessite l’accès en écriture au projet et l’enregistrement des sessions",
    'Choisissez des projets différents'
  ],
  ja: [
    '{0} 件のスキル', 'このチャットを削除しています', 'プロジェクトの選択中にチャットが変更されました',
    'ワーカーとヘルパーのプロジェクトは所有元のチャットから引き継がれます',
    'このチャットは既にローカルプロジェクトに属しています', '現在のローカル一覧にプロジェクトが見つかりません',
    'スキルのインストールには作成権限が必要です', 'ファイルの読み取りは無効です',
    'プロジェクト知識の作成は無効です',
    'ECC 学習の変更にはプロジェクトへの書き込み権限とセッション記録が必要です',
    '異なるプロジェクトを選択してください'
  ],
  ko: [
    '스킬 {0}개', '이 채팅을 삭제하는 중입니다', '프로젝트를 선택하는 동안 채팅이 변경되었습니다',
    '워커 및 도우미 프로젝트는 소유 채팅에서 상속됩니다',
    '이 채팅은 이미 로컬 프로젝트에 속해 있습니다', '활성 로컬 목록에서 프로젝트를 찾을 수 없습니다',
    '스킬을 설치하려면 생성 권한이 필요합니다', '파일 읽기가 비활성화되었습니다',
    '프로젝트 지식 생성이 비활성화되었습니다',
    'ECC 학습을 변경하려면 프로젝트 쓰기 권한과 세션 기록이 필요합니다',
    '서로 다른 프로젝트를 선택하세요'
  ],
  'pt-BR': [
    '{0} skill', 'Este chat está sendo excluído', 'O chat mudou durante a seleção do projeto',
    'Os projetos dos workers e auxiliares são herdados do chat responsável',
    'Este chat já pertence a um projeto local', 'Projeto não encontrado no catálogo local ativo',
    'Instalar uma Skill exige permissão de criação', 'A leitura de arquivos está desativada',
    'A criação de conhecimento do projeto está desativada',
    'Alterar o aprendizado ECC exige permissão de escrita no projeto e registro de sessões',
    'Escolha projetos diferentes'
  ],
  'pt-PT': [
    '{0} skill', 'Esta conversa está a ser eliminada', 'A conversa mudou durante a escolha do projeto',
    'Os projetos dos workers e auxiliares são herdados da conversa responsável',
    'Esta conversa já pertence a um projeto local', 'Projeto não encontrado no catálogo local ativo',
    'Instalar uma Skill requer permissão de criação', 'A leitura de ficheiros está desativada',
    'A criação de conhecimento do projeto está desativada',
    'Alterar a aprendizagem ECC requer permissão de escrita no projeto e registo de sessões',
    'Escolha projetos diferentes'
  ],
  ru: [
    '{0} навык', 'Этот чат удаляется', 'Чат изменился во время выбора проекта',
    'Проекты работников и помощников наследуются от их исходного чата',
    'Этот чат уже относится к локальному проекту', 'Проект не найден в активном локальном каталоге',
    'Для установки навыка требуется разрешение на создание', 'Чтение файлов отключено',
    'Создание знаний проекта отключено',
    'Для изменения обучения ECC нужны права записи в проекте и запись сеансов',
    'Выберите разные проекты'
  ],
  tr: [
    '{0} beceri', 'Bu sohbet siliniyor', 'Proje seçimi sırasında sohbet değişti',
    'Çalışan ve yardımcı projeleri, bağlı oldukları sohbetten devralınır',
    'Bu sohbet zaten yerel bir projeye ait', 'Proje etkin yerel katalogda bulunamadı',
    'Beceri yüklemek için oluşturma izni gerekir', 'Dosya okuma devre dışı',
    'Proje bilgisi oluşturma devre dışı',
    'ECC öğrenimini değiştirmek için projeye yazma izni ve oturum kaydı gerekir',
    'Farklı projeler seçin'
  ],
  vi: [
    '{0} kỹ năng', 'Đang xóa cuộc trò chuyện này', 'Cuộc trò chuyện đã thay đổi khi chọn dự án',
    'Dự án của worker và trợ lý được kế thừa từ cuộc trò chuyện sở hữu chúng',
    'Cuộc trò chuyện này đã thuộc về một dự án cục bộ', 'Không tìm thấy dự án trong danh mục cục bộ đang dùng',
    'Cần quyền tạo để cài đặt kỹ năng', 'Đã tắt quyền đọc tệp',
    'Đã tắt tính năng tạo kiến thức dự án',
    'Thay đổi học tập ECC cần quyền ghi dự án và ghi lại phiên',
    'Hãy chọn các dự án khác nhau'
  ],
  'zh-CN': [
    '{0} 个技能', '正在删除此聊天', '选择项目时聊天已发生变化',
    '工作代理与辅助代理的项目继承自所属聊天',
    '此聊天已属于一个本地项目', '在当前本地项目列表中找不到该项目',
    '安装技能需要创建权限', '文件读取已禁用',
    '创建项目知识已禁用',
    '修改 ECC 学习需要项目写入权限和会话记录',
    '请选择不同的项目'
  ],
  'zh-TW': [
    '{0} 個技能', '正在刪除此聊天', '選擇專案時聊天已變更',
    '工作代理與輔助代理的專案會繼承所屬聊天的專案',
    '此聊天已屬於某個本機專案', '在目前的本機專案清單中找不到該專案',
    '安裝技能需要建立權限', '檔案讀取已停用',
    '建立專案知識已停用',
    '修改 ECC 學習需要專案寫入權限及工作階段記錄',
    '請選擇不同的專案'
  ]
};

const checkOnly = process.argv.includes('--check');
let missing = 0;
for (const [language, values] of Object.entries(translations)) {
  if (values.length !== keys.length) throw new Error(`${language}: ${values.length} values for ${keys.length} keys`);
  const path = join('src', 'renderer', 'locales', `${language}.json`);
  const original = readFileSync(path, 'utf8');
  const catalog = JSON.parse(original);
  const additional = keys.flatMap((key, i) => Object.hasOwn(catalog, key) ? [] : [[key, values[i]]]);
  missing += additional.length;
  if (!checkOnly && additional.length) {
    const match = /\n}\s*$/.exec(original);
    if (!match) throw new Error(`${path}: unexpected JSON ending`);
    const at = match.index;
    const fragment = additional.map(([key, value]) => `  ${JSON.stringify(key)}: ${JSON.stringify(value)}`).join(',\n');
    const next = original.slice(0, at) + ',\n' + fragment + original.slice(at);
    JSON.parse(next);
    writeFileSync(path, next, 'utf8');
  }
}
if (checkOnly && missing) throw new Error(`${missing} missing v2.1.41 translation keys`);
console.log(checkOnly ? 'v2.1.41 additional translations complete' : `Added ${missing} translations without replacing existing keys`);
