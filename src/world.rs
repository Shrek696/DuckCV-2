use crate::fonts::FontRegistry;
use typst::diag::{FileError, FileResult};
use typst::foundations::{Bytes, Datetime, Duration};
use typst::syntax::{FileId, RootedPath, Source, VirtualPath, VirtualRoot};
use typst::text::{Font, FontBook};
use typst::utils::LazyHash;
use typst::{Library, LibraryExt, World};

pub struct DuckCvWorld<'a> {
    library: &'a LazyHash<Library>,
    fonts: &'a FontRegistry,
    main_id: FileId,
    common_id: FileId,
    data_id: FileId,
    photo_id: FileId,
    main_source: Source,
    common_source: Source,
    data_bytes: Bytes,
    photo_bytes: Option<Bytes>,
}

impl<'a> DuckCvWorld<'a> {
    pub fn new(
        library: &'a LazyHash<Library>,
        fonts: &'a FontRegistry,
        main_markup: &str,
        common_markup: &str,
        data_json: &str,
        photo_png: Option<Vec<u8>>,
    ) -> Result<Self, String> {
        let main_id = make_file_id("main.typ")?;
        let common_id = make_file_id("common.typ")?;
        let data_id = make_file_id("data.json")?;
        let photo_id = make_file_id("photo.png")?;

        Ok(Self {
            library,
            fonts,
            main_id,
            common_id,
            data_id,
            photo_id,
            main_source: Source::new(main_id, main_markup.to_string()),
            common_source: Source::new(common_id, common_markup.to_string()),
            data_bytes: Bytes::new(data_json.as_bytes().to_vec()),
            photo_bytes: photo_png.map(Bytes::new),
        })
    }
}

fn make_file_id(path: &str) -> Result<FileId, String> {
    let vpath =
        VirtualPath::new(path).map_err(|e| format!("VirtualPath error for {path}: {e:?}"))?;
    Ok(RootedPath::new(VirtualRoot::Project, vpath).intern())
}

impl World for DuckCvWorld<'_> {
    fn library(&self) -> &LazyHash<Library> {
        self.library
    }

    fn book(&self) -> &LazyHash<FontBook> {
        self.fonts.book()
    }

    fn main(&self) -> FileId {
        self.main_id
    }

    fn source(&self, id: FileId) -> FileResult<Source> {
        if id == self.main_id {
            Ok(self.main_source.clone())
        } else if id == self.common_id {
            Ok(self.common_source.clone())
        } else {
            Err(FileError::NotFound(id.vpath().get_without_slash().into()))
        }
    }

    fn file(&self, id: FileId) -> FileResult<Bytes> {
        if id == self.data_id {
            Ok(self.data_bytes.clone())
        } else if id == self.photo_id {
            if let Some(ref bytes) = self.photo_bytes {
                Ok(bytes.clone())
            } else {
                Err(FileError::NotFound(id.vpath().get_without_slash().into()))
            }
        } else {
            Err(FileError::NotFound(id.vpath().get_without_slash().into()))
        }
    }

    fn font(&self, index: usize) -> Option<Font> {
        self.fonts.font(index)
    }

    fn today(&self, _offset: Option<Duration>) -> Option<Datetime> {
        // Deterministic date avoids clock dependencies inside WASM and PDF output.
        Datetime::from_ymd(2026, 12, 22)
    }
}

pub fn new_shared_library() -> LazyHash<Library> {
    LazyHash::new(Library::default())
}
